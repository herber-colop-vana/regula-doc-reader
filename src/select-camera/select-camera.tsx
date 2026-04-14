import { useEffect, useState } from "react";

type Camera = {
  deviceId: string;
  label: string;
};

export type SelectCameraProps = {
  selectedCameraId: string;
  onSelectCameraId: (cameraId: string) => void;
  cameras: Camera[];
};

export const SelectCamera = ({
  selectedCameraId,
  onSelectCameraId,
  cameras,
}: SelectCameraProps) => {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSelectCameraId(e.target.value);
  };
  return (
    <div>
      <div>Available devies:</div>
      <div>
        <select onChange={handleChange} value={selectedCameraId}>
          {cameras.map((camera) => (
            <option key={camera.deviceId} value={camera.deviceId}>
              {camera.label || "Cámara sin nombre"}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export const useSelectCamera = () => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>("");
  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices().then((devices) => {
      const videoDevices = devices.filter(
        (device) => device.kind === "videoinput",
      );
      const cameras = videoDevices.map((device) => ({
        deviceId: device.deviceId,
        label: device.label,
      }));
      if (cameras.length > 0) {
        setCameras(cameras);
        setSelectedCamera(cameras[0].deviceId);
      }
    });
  }, []);

  const handleSelectCameraId = (cameraId: string) => {
    setSelectedCamera(cameraId);
  };

  const control = (
    <SelectCamera
      selectedCameraId={selectedCamera}
      onSelectCameraId={handleSelectCameraId}
      cameras={cameras}
    />
  );

  return {
    cameras,
    selectedCamera,
    control,
  } as const;
};
