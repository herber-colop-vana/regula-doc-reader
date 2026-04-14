import { useEffect, useRef } from "react";
import {
  defineComponents,
  DocumentReaderService,
  EventActions,
  InternalScenarios,
  DocumentReaderApi,
  ResponseCode,
  Scenario,
  type DocumentReaderDetailType,
  type TransactionEvent,
  type IDocumentReader,
  type DocumentReaderWebComponent,
} from "@regulaforensics/vp-frontend-document-components";
import "./regula-document-reader.css";

declare global {
  /* Extend the JSX namespace to include the custom document-reader web component */
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace React.JSX {
    interface IntrinsicElements {
      "document-reader": React.DetailedHTMLProps<
        IDocumentReader & React.HTMLAttributes<DocumentReaderWebComponent>,
        DocumentReaderWebComponent
      >;
    }
  }
}

export enum RegulaDocumentReaderError {
  CAPTURE_FAILED = "CAPTURE_FAILED",
  DEVICE_ERROR = "DEVICE_ERROR",
}

export type RegulaDocumentReaderProps = {
  licenseKey: string;
  tag: string;
  regulaDocumentApi: string;
  cameraDeviceId?: string;
  onComplete: (
    transactionId: string,
    frontDataUrl: string,
    backDataUrl: string,
  ) => void;
  onCancel: () => void;
  onError: (error: RegulaDocumentReaderError, cause: Error) => void;
};

type BuilderParams = Omit<RegulaDocumentReaderProps, "licenseKey">;

type DetailData = {
  response?: {
    TransactionInfo?: {
      TransactionID: string;
    };
    rawResponse?: {
      morePagesAvailable?: boolean;
      fieldList?: Array<{
        fieldName: string;
        valueList: Array<{
          value: string;
        }>;
      }>;
    };
  };
  status?: ResponseCode;
  reason?: string;
};

const buildListener =
  (params: BuilderParams) =>
  (eventData: CustomEvent<DocumentReaderDetailType | TransactionEvent>) => {
    const asyncCall = async (
      eventData: CustomEvent<DocumentReaderDetailType | TransactionEvent>,
    ) => {
      const { regulaDocumentApi, onComplete, onCancel, onError, tag } = params;
      try {
        const documentReaderApi = new DocumentReaderApi({
          basePath: regulaDocumentApi,
        });
        const action = eventData.detail.action;
        const detailData = eventData.detail.data as DetailData;
        const transactionId =
          detailData?.response?.TransactionInfo?.TransactionID;
        const status = detailData?.status;
        switch (action) {
          case EventActions.PROCESS_FINISHED:
            if (status === ResponseCode.OK) {
              if (detailData?.response?.rawResponse?.morePagesAvailable) {
                void window.RegulaDocumentSDK.startNewPage();
                return;
              }
              if (!transactionId) {
                throw new Error("Transaction ID is missing in the event data.");
              }
              const imagesFieldList =
                eventData.detail.data?.response?.images?.fieldList;
              if (!imagesFieldList || imagesFieldList.length === 0) {
                throw new Error("No images found in the event data.");
              }
              const frontSide = imagesFieldList?.find(
                (record) => record.fieldName === "Document front side",
              );
              let frontDataUrl: string | undefined;
              let backDataUrl: string | undefined;
              if (
                frontSide?.valueList?.length &&
                frontSide.valueList.length >= 3
              ) {
                frontDataUrl = frontSide.valueList.find(
                  (record) =>
                    record.pageIndex === 0 && record.containerType === 1,
                )?.value;
                backDataUrl = frontSide.valueList.find(
                  (record) =>
                    record.pageIndex === 1 && record.containerType === 1,
                )?.value;
              }
              if (!frontDataUrl || !backDataUrl) {
                throw new Error(
                  "Front or back image data URL is missing in the event data.",
                );
              }
              await window.RegulaDocumentSDK.finalizePackage();
              await documentReaderApi.reprocessTransaction(transactionId, {
                tag,
                processParam: {
                  scenario: Scenario.FULL_AUTH,
                  checkAuth: true,
                  authParams: {
                    checkPhotoEmbedding: true,
                    checkPhotoComparison: true,
                    checkUVLuminiscence: false,
                    checkIRB900: false,
                    checkIRVisibility: false,
                    checkAxial: false,
                    checkFibers: false,
                    checkImagePatterns: true,
                    checkExtMRZ: true,
                    checkExtOCR: true,
                  },
                },
              });
              onComplete(transactionId, frontDataUrl, backDataUrl);
            } else if (detailData?.reason === "CAMERA_UNKNOWN_ERROR") {
              onError(
                RegulaDocumentReaderError.DEVICE_ERROR,
                new Error("Camera unknown error"),
              );
            } else {
              throw new Error(
                `Document reading process finished with status: ${status}`,
              );
            }
            break;
          case EventActions.CAMERA_PROCESS_CLOSED:
          case EventActions.CLOSE:
            onCancel();
            break;

          default:
            break;
        }
      } catch (error) {
        const cause =
          error instanceof Error
            ? error
            : new Error(
                "Unknown error occurred during document reading process.",
              );
        onError(RegulaDocumentReaderError.CAPTURE_FAILED, cause);
      }
    };
    void asyncCall(eventData);
  };

export const RegulaDocumentReader = ({
  licenseKey,
  tag,
  regulaDocumentApi,
  onComplete,
  onCancel,
  onError,
  cameraDeviceId,
}: RegulaDocumentReaderProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const elementRef = useRef<DocumentReaderWebComponent>(null);
  useEffect(() => {
    if (window.RegulaDocumentSDK) {
      return;
    }
    if (tag && regulaDocumentApi && licenseKey) {
      window.RegulaDocumentSDK = new DocumentReaderService();
      window.RegulaDocumentSDK.recognizerProcessParam = {
        tag,
        processParam: {
          scenario: InternalScenarios.MrzAndLocate,
          multipageProcessing: true,
          backendProcessing: {
            serviceURL: regulaDocumentApi,
          },
        },
      };
      window.RegulaDocumentSDK.imageProcessParam = {
        processParam: {
          scenario: InternalScenarios.MrzAndLocate,
        },
      };
      const initializeSDK = async () => {
        await defineComponents();
        await window.RegulaDocumentSDK.initialize({
          license: licenseKey,
        });
      };
      void initializeSDK();
    }
  }, [tag, regulaDocumentApi, licenseKey]);
  useEffect(() => {
    const containerCurrent = containerRef.current;
    if (!containerCurrent) {
      return;
    }
    const listener = buildListener({
      tag,
      regulaDocumentApi,
      onComplete,
      onCancel,
      onError,
    });
    containerCurrent.addEventListener("document-reader", listener);
    return () => {
      containerCurrent.removeEventListener("document-reader", listener);
    };
  }, [tag, regulaDocumentApi, onComplete, onCancel, onError]);
  useEffect(() => {
    const elementRefCurrent = elementRef.current;
    if (!elementRefCurrent) {
      return;
    }
    console.log(
      "[>>>>>>>>>>>>>>>>>>] Setting cameraId for RegulaDocumentReader:",
      cameraDeviceId,
    );
    elementRefCurrent.settings = {
      changeCameraButton: false,
      uploadFileButton: false,
      manualMultipageMode: false,
      newLayout: true,
      startScreen: false,
      skipButton: false,
      locale: "es",
      copyright: false,
      cameraId: cameraDeviceId,
    };
  }, [elementRef.current, cameraDeviceId]);
  return (
    <div className="regula-document-reader" ref={containerRef}>
      <document-reader ref={elementRef}></document-reader>
    </div>
  );
};
