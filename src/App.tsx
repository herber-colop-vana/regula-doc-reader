import React, { useState, useEffect } from "react";
import {
  RegulaDocumentReader,
  RegulaDocumentReaderError,
} from "./regula-document-reader/regula-document-reader";
import { useSelectCamera } from "./select-camera/select-camera";
import "./App.css";

const configs = {
  regulaDocumentApi: "https://regula.dev.vana.gt/document",
  licenseKey: "<LICENSE_KEY>",
};

function App() {
  const [isOpen, setIsOpen] = useState(false);
  const [tag, setTag] = useState("");

  useEffect(() => {
    const randomTag = Math.random().toString(36).substring(2, 15);
    setTag(randomTag);
  }, []);

  const { control, selectedCamera } = useSelectCamera();

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleComplete = () => {
    console.log("Document reader completed");
  };

  const handleCancel = () => {
    setIsOpen(false);
    console.log("Document reader cancelled");
  };

  const handleError = (type: RegulaDocumentReaderError, error: Error) => {
    console.error("Document reader error:", type, error);
  };

  return (
    <div className="App">
      {isOpen ? (
        <RegulaDocumentReader
          licenseKey={configs.licenseKey}
          tag={tag}
          regulaDocumentApi={configs.regulaDocumentApi}
          onComplete={handleComplete}
          onCancel={handleCancel}
          onError={handleError}
          cameraDeviceId={selectedCamera}
        />
      ) : (
        <div>
          {control}
          <br />
          <button className="open-doc-reader-button" onClick={handleOpen}>
            Open Regula Document Reader
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
