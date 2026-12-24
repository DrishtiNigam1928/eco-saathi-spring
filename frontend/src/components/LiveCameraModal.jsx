import { useState, useEffect, useRef } from "react";
import { Camera, RefreshCw, X, Upload, AlertTriangle } from "lucide-react";

export default function LiveCameraModal({
  isOpen,
  onClose,
  onCapture,
  onFallbackNativeCamera
}) {
  const [facingMode, setFacingMode] = useState("environment");
  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      stopStream();
      setReady(false);
      setCameraError("");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Live browser camera is unavailable on this connection. Use Device Camera / Upload instead."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        const msg =
          err?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in browser settings or use Device Camera / Upload below."
            : err?.name === "NotFoundError"
              ? "No camera device found on this system. Use Upload from Gallery instead."
              : "Unable to open live camera preview. Use Device Camera / Upload below.";
        setCameraError(msg);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, facingMode]);

  if (!isOpen) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera_${Date.now()}.jpg`, {
          type: "image/jpeg"
        });
        stopStream();
        onCapture(file);
        onClose();
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Live Camera Capture"
    >
      <div className="bg-white w-full max-w-lg border border-gray-300 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-900">
            <Camera size={16} className="text-green-700" />
            Live Camera Capture
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close camera"
            className="text-gray-500 hover:text-gray-900 p-1 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {cameraError ? (
            <div className="bg-amber-50 border border-amber-300 p-4 text-xs text-amber-900 space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle size={15} className="shrink-0" />
                Camera Unavailable
              </div>
              <p>{cameraError}</p>
            </div>
          ) : (
            <div className="relative bg-black border border-gray-200 overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setReady(true)}
                className="w-full h-64 sm:h-72 object-cover"
              />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center text-white text-xs bg-black/60">
                  Starting camera...
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!cameraError && (
              <>
                <button
                  type="button"
                  onClick={handleCapture}
                  disabled={!ready}
                  className="sa-btn px-4 py-2.5 text-xs sm:text-sm font-bold flex-1 justify-center disabled:opacity-50"
                >
                  <Camera size={16} /> Capture Photo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((prev) =>
                      prev === "environment" ? "user" : "environment"
                    )
                  }
                  className="sa-btn secondary px-3 py-2.5 text-xs font-semibold"
                  title="Switch front/rear camera"
                >
                  <RefreshCw size={14} /> Flip
                </button>
              </>
            )}

            {onFallbackNativeCamera && (
              <button
                type="button"
                onClick={onFallbackNativeCamera}
                className="sa-btn secondary px-3 py-2.5 text-xs font-semibold"
              >
                <Upload size={14} /> Device Camera / File
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
