import { useState, useEffect, useCallback, useRef } from "react";
import { Camera, MapPin, RefreshCw, AlertTriangle, CheckCircle2, X, Loader2, ShieldAlert } from "lucide-react";
import { verifyResolutionEvidenceApi } from "../services/api";

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const MAX_GEO_METERS = 250;

export default function ResolutionProofPanel({
  issue,
  proofFile,
  proofPreview,
  proofCoords,
  resolutionRemarks = "",
  onChangeFile,
  onChangeCoords,
  onVerificationChange,
  errorMsg = ""
}) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [gpsAccuracy, setGpsAccuracy] = useState(null);

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null); // { verified, message, visualFindings, exifMatched }

  const onVerificationChangeRef = useRef(onVerificationChange);
  const remarksRef = useRef(resolutionRemarks);
  useEffect(() => {
    onVerificationChangeRef.current = onVerificationChange;
    remarksRef.current = resolutionRemarks;
  });

  const runLiveVerification = useCallback(
    async (fileToCheck, coordsToCheck) => {
      if (!fileToCheck || !coordsToCheck || !issue?.id) {
        setVerifyResult(null);
        onVerificationChangeRef.current?.(false);
        return;
      }

      setVerifying(true);
      onVerificationChangeRef.current?.(false);
      try {
        const res = await verifyResolutionEvidenceApi({
          issueId: issue.tracking_id || issue.id,
          resolutionImage: fileToCheck,
          resolution_lat: coordsToCheck.lat,
          resolution_lng: coordsToCheck.lng,
          resolution_remarks: remarksRef.current
        });

        if (res?.success && res?.verified) {
          setVerifyResult({
            verified: true,
            message: res.reason || "Photo verified for this complaint location and issue.",
            visualFindings: res.visualFindings || "",
            exifMatched: Boolean(res.exifMatched)
          });
          onVerificationChangeRef.current?.(true);
        } else {
          setVerifyResult({
            verified: false,
            message: res?.message || "Photo rejected — does not match this complaint location or issue.",
            visualFindings: res?.visualFindings || ""
          });
          onVerificationChangeRef.current?.(false);
        }
      } catch {
        setVerifyResult({
          verified: false,
          message: "Unable to verify resolution evidence right now. Please try again."
        });
        onVerificationChangeRef.current?.(false);
      } finally {
        setVerifying(false);
      }
    },
    [issue?.id, issue?.tracking_id]
  );

  useEffect(() => {
    if (proofFile && proofCoords) {
      runLiveVerification(proofFile, proofCoords);
    } else {
      setVerifyResult(null);
      onVerificationChangeRef.current?.(false);
    }
  }, [proofFile, proofCoords, runLiveVerification]);

  const captureLiveGps = () => {
    if (!navigator.geolocation) {
      setGpsError("Browser geolocation is unavailable on this device.");
      return;
    }

    setGpsLoading(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setGpsAccuracy(Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null);
        onChangeCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err?.code === 1
            ? "Location permission denied. Allow GPS access to verify you are at the complaint site."
            : "Unable to get live GPS signal. Try again outdoors near the complaint location."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVerifyResult(null);
    onVerificationChange?.(false);
    onChangeFile(file, URL.createObjectURL(file));
    if (!proofCoords) {
      captureLiveGps();
    }
  };

  const handleClearFile = () => {
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setVerifyResult(null);
    onVerificationChange?.(false);
    onChangeFile(null, null);
  };

  const issueLat = Number(issue?.lat);
  const issueLng = Number(issue?.lng);
  const distanceMeters =
    proofCoords && Number.isFinite(issueLat) && Number.isFinite(issueLng)
      ? Math.round(haversineMeters(issueLat, issueLng, proofCoords.lat, proofCoords.lng))
      : null;
  const withinRange = distanceMeters === null ? true : distanceMeters <= MAX_GEO_METERS;

  const activeError =
    errorMsg || (verifyResult && !verifyResult.verified ? verifyResult.message : "");

  return (
    <div className="bg-amber-50/60 border border-amber-300 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
          <Camera size={15} className="text-green-700" />
          Geo-Tagged Resolution Proof (Required to Resolve & Close)
        </span>
        <button
          type="button"
          onClick={captureLiveGps}
          disabled={gpsLoading}
          className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw size={12} className={gpsLoading ? "animate-spin" : ""} />
          {gpsLoading ? "Capturing GPS..." : proofCoords ? "Refresh Live GPS" : "Capture Live GPS"}
        </button>
      </div>

      <p className="text-[11px] text-gray-600">
        Capture/upload a real on-site photo of the resolved issue (no screenshots or anonymous photos). Geotag must match the complaint location{" "}
        {Number.isFinite(issueLat) && Number.isFinite(issueLng)
          ? `(${issueLat.toFixed(5)}, ${issueLng.toFixed(5)}, within ${MAX_GEO_METERS}m)`
          : ""}
        {" "}and the photo is verified to match the same site &amp; issue.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        {/* PHOTO INPUT */}
        <div
          className={`bg-white border p-3 text-center ${
            verifyResult?.verified === false
              ? "border-red-400 bg-red-50/30"
              : verifyResult?.verified === true
                ? "border-green-500"
                : "border-dashed border-gray-300"
          }`}
        >
          {!proofPreview ? (
            <label className="cursor-pointer block py-3">
              <Camera size={22} className="mx-auto text-gray-500 mb-1" />
              <span className="text-xs font-semibold text-gray-700 block">
                Capture / Upload Proof Photo
              </span>
              <span className="text-[10px] text-gray-400">On-site JPEG, PNG, WebP (No screenshots)</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={handleClearFile}
                title="Remove proof photo"
                className="absolute -top-2 -right-2 bg-white border border-gray-300 rounded-full p-1 text-gray-600 hover:text-red-600 cursor-pointer"
              >
                <X size={12} />
              </button>
              <img
                src={proofPreview}
                alt="Resolution Proof"
                className="w-full h-28 object-cover border border-gray-200"
              />
              {verifying ? (
                <span className="text-[11px] text-amber-800 font-semibold mt-1.5 inline-flex items-center gap-1">
                  <Loader2 size={12} className="animate-spin" /> Verifying site, GPS &amp; issue...
                </span>
              ) : verifyResult?.verified === true ? (
                <span className="text-[11px] text-green-700 font-semibold mt-1.5 block">
                  ✓ Verified Same Site &amp; Issue
                </span>
              ) : verifyResult?.verified === false ? (
                <span className="text-[11px] text-red-700 font-semibold mt-1.5 block">
                  ✗ Rejected — Not Valid Evidence
                </span>
              ) : (
                <span className="text-[11px] text-gray-600 font-medium mt-1.5 block truncate">
                  {gpsLoading ? "Waiting for GPS to verify..." : proofFile?.name}
                </span>
              )}
            </div>
          )}
        </div>

        {/* LIVE GEOTAG STATUS */}
        <div className="bg-white border border-gray-200 p-3 text-xs space-y-1.5">
          <span className="font-semibold text-gray-800 flex items-center gap-1">
            <MapPin size={14} className="text-green-700" /> Admin Geotag Verification
          </span>

          {proofCoords ? (
            <>
              <p className="font-mono text-[11px] text-gray-700">
                {proofCoords.lat.toFixed(5)}, {proofCoords.lng.toFixed(5)}
                {gpsAccuracy !== null ? ` (±${gpsAccuracy}m)` : ""}
              </p>
              {distanceMeters !== null && (
                <p className={`text-[11px] font-semibold flex items-center gap-1 ${withinRange ? "text-green-700" : "text-red-700"}`}>
                  {withinRange ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                  {distanceMeters}m from complaint location{" "}
                  {withinRange ? `(Within ${MAX_GEO_METERS}m ✓)` : `(Exceeds ${MAX_GEO_METERS}m limit ✗)`}
                </p>
              )}
              {verifyResult?.exifMatched && (
                <p className="text-[10px] text-green-700 font-semibold">
                  ✓ Photo location data matched complaint site
                </p>
              )}
            </>
          ) : (
            <p className="text-[11px] text-gray-500">
              {gpsLoading ? "Acquiring live GPS coordinates..." : "No GPS captured yet. Upload a photo or click Capture Live GPS."}
            </p>
          )}

          {gpsError && (
            <p className="text-[11px] text-red-700 font-medium">{gpsError}</p>
          )}
        </div>
      </div>

      {verifyResult?.verified && verifyResult.visualFindings && (
        <div className="p-2.5 bg-green-50 border border-green-300 text-green-900 text-xs">
          <strong>Verification:</strong> {verifyResult.visualFindings} — {verifyResult.message}
        </div>
      )}

      {activeError && (
        <div role="alert" className="p-2.5 bg-red-50 border-2 border-red-400 text-red-800 text-xs flex items-start gap-2 font-medium">
          <ShieldAlert size={16} className="shrink-0 mt-0.5 text-red-600" />
          <div>
            <p>{activeError}</p>
            {verifyResult?.visualFindings && !verifyResult?.verified && (
              <p className="text-[11px] text-red-700 mt-1">
                <strong>Details:</strong> {verifyResult.visualFindings}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
