import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { 
  Camera, Mic, Square, MapPin, Sparkles, CheckCircle2, 
  AlertTriangle, ShieldCheck, ArrowRight, Loader2, RefreshCw,
  X, Copy, Check
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import LiveCameraModal from "../../components/LiveCameraModal";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { reportIssue, uploadVoiceNote, analyzeWithAI, getAIStatus } from "../../services/api";

function GeotagMapController({ coords, onSelectPin }) {
  const map = useMap();

  useEffect(() => {
    map.setView([coords.lat, coords.lng], map.getZoom(), { animate: true });
  }, [coords.lat, coords.lng, map]);

  useMapEvents({
    click(e) {
      onSelectPin(e.latlng.lat, e.latlng.lng);
    }
  });

  return null;
}

export default function ReportIssue() {
  const navigate = useNavigate();

  // Citizen info from session
  const [citizenName, setCitizenName] = useState("");
  const [citizenPhone, setCitizenPhone] = useState("");

  useEffect(() => {
    const user = localStorage.getItem("citizenName");
    const phone = localStorage.getItem("citizenPhone");
    if (!user) {
      navigate("/login?redirect=/report");
    } else {
      setCitizenName(user);
      if (phone) setCitizenPhone(phone);
    }
  }, [navigate]);

  // Form Fields
  const [location, setLocation] = useState("");
  const [landmark, setLandmark] = useState("");
  const [area, setArea] = useState("");
  const [coords, setCoords] = useState({ lat: 25.3176, lng: 82.9739 });
  const [geoStatus, setGeoStatus] = useState("detecting"); // 'detecting' | 'captured' | 'manual' | 'denied'
  const [geoAccuracy, setGeoAccuracy] = useState(null);
  const [geoAddress, setGeoAddress] = useState("");
  const [geoError, setGeoError] = useState("");
  const [description, setDescription] = useState("");
  const MAX_PHOTOS = 3;
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [photoLimitNotice, setPhotoLimitNotice] = useState("");
  const [userUrgency, setUserUrgency] = useState("Medium");
  const [cameraOpen, setCameraOpen] = useState(false);
  const photoInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Voice recording & speech transcription state
  const [recording, setRecording] = useState(false);
  const [audioURL, setAudioURL] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [audioTranscript, setAudioTranscript] = useState("");
  const [speechLang, setSpeechLang] = useState("en-IN");
  const [speechSupported] = useState(
    () => typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef("");
  const audioChunks = useRef([]);

  // AI Processing State
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [scrollToErrorCount, setScrollToErrorCount] = useState(0);
  const confirmationRef = useRef(null);
  const errorBannerRef = useRef(null);

  useEffect(() => {
    if (submittedData) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [submittedData]);

  useEffect(() => {
    if (scrollToErrorCount > 0) {
      if (errorBannerRef.current) {
        errorBannerRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [scrollToErrorCount]);

  useEffect(() => {
    if (!showSuccessPopup) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setShowSuccessPopup(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSuccessPopup]);

  const handleCopyTrackingId = async () => {
    if (!submittedData?.tracking_id) return;
    try {
      await navigator.clipboard.writeText(submittedData.tracking_id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts
    }
  };

  const renderCopyIdButton = () => (
    <button
      type="button"
      onClick={handleCopyTrackingId}
      className="text-xs px-2.5 py-1 border border-green-600 text-green-700 bg-white hover:bg-green-50 inline-flex items-center gap-1 cursor-pointer"
      title="Copy Tracking ID"
    >
      {copiedId ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
    </button>
  );

  const handleResetReport = () => {
    setSubmittedData(null);
    setShowSuccessPopup(false);
    setCopiedId(false);
    setDescription("");
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImageFiles([]);
    setImagePreviews([]);
    setPhotoLimitNotice("");
    setAudioURL(null);
    setAudioFile(null);
    setAudioTranscript("");
    transcriptRef.current = "";
    setAiResult(null);
    detectLocation();
  };

  const reverseGeocodeCoords = useCallback(async (latitude, longitude) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data?.address || {};
      const areaCandidate =
        addr.suburb || addr.neighbourhood || addr.road || addr.city_district || addr.town || addr.village || "";
      const display = data?.display_name || "";
      if (display) {
        setGeoAddress(display);
        setLocation(display);
      }
      if (areaCandidate) {
        setArea((prev) => (prev.trim() ? prev : areaCandidate));
      }
    } catch {
      // Non-blocking: coordinates remain valid even when offline
    }
  }, []);

  // ---------------- AUTO LOCATION DETECT (LIVE GPS GEOTAG) ----------------
  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoStatus("denied");
      setGeoAccuracy(null);
      setGeoError("Browser geolocation is unavailable. Click on the map below to pin the exact location.");
      setLocation("Lat: 25.31760, Lng: 82.97390 (Default)");
      return;
    }

    setGeoStatus("detecting");
    setGeoError("");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setCoords({ lat: latitude, lng: longitude });
        setGeoStatus("captured");
        setGeoAccuracy(Number.isFinite(accuracy) ? Math.round(accuracy) : null);
        setGeoError("");
        setLocation(`Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}`);
        reverseGeocodeCoords(latitude, longitude);
      },
      (err) => {
        setGeoStatus("denied");
        setGeoAccuracy(null);
        setGeoError(
          err?.code === 1
            ? "Location permission denied. Allow GPS in browser settings or click the map to pin the location."
            : "Unable to acquire live GPS signal. Click anywhere on the map to pin the exact issue spot."
        );
        setLocation((prev) => prev || "Lat: 25.31760, Lng: 82.97390 (Fallback)");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }, [reverseGeocodeCoords]);

  const handleMapPinSelect = (latitude, longitude) => {
    setCoords({ lat: latitude, lng: longitude });
    setGeoStatus("manual");
    setGeoAccuracy(null);
    setGeoError("");
    setLocation(`Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}`);
    reverseGeocodeCoords(latitude, longitude);
  };

  useEffect(() => {
    detectLocation();
    getAIStatus()
      .then((res) => {
        if (res?.success) setAiStatus(res);
      })
      .catch(() => {});

    return () => {
      recognitionRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [detectLocation]);

  // ---------------- IMAGE UPLOAD & LIVE CAMERA (UP TO 3 PHOTOS) ----------------
  const attachImageFiles = (picked = []) => {
    if (!picked || picked.length === 0) return;

    const remainingSlots = MAX_PHOTOS - imageFiles.length;
    if (remainingSlots <= 0) {
      setPhotoLimitNotice(`Maximum ${MAX_PHOTOS} photos allowed per complaint. Remove one to add another.`);
      return;
    }

    const accepted = picked.slice(0, remainingSlots);
    if (picked.length > remainingSlots) {
      setPhotoLimitNotice(
        `Maximum ${MAX_PHOTOS} photos allowed per complaint. Only the first ${MAX_PHOTOS} were attached.`
      );
    } else {
      setPhotoLimitNotice("");
    }

    const updatedFiles = [...imageFiles, ...accepted];
    const updatedPreviews = [...imagePreviews, ...accepted.map((file) => URL.createObjectURL(file))];

    setErrorMessage("");
    setImageFiles(updatedFiles);
    setImagePreviews(updatedPreviews);
    // Trigger real AI Vision Analysis across all uploaded photos
    triggerAIAnalysis({ customDesc: description, nextImageFiles: updatedFiles });
  };

  const handleImageUpload = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    attachImageFiles(picked);
  };

  const handleRemoveImage = (e, indexToRemove) => {
    e.preventDefault();
    e.stopPropagation();
    const targetUrl = imagePreviews[indexToRemove];
    if (targetUrl) URL.revokeObjectURL(targetUrl);

    const updatedFiles = imageFiles.filter((_, idx) => idx !== indexToRemove);
    const updatedPreviews = imagePreviews.filter((_, idx) => idx !== indexToRemove);

    setImageFiles(updatedFiles);
    setImagePreviews(updatedPreviews);
    setPhotoLimitNotice("");
    setErrorMessage("");

    if (updatedFiles.length > 0 || description.trim() || audioFile || audioTranscript.trim()) {
      triggerAIAnalysis({ customDesc: description, nextImageFiles: updatedFiles });
    } else {
      setAiResult(null);
    }
  };

  // ---------------- VOICE RECORDING + WEB SPEECH API ----------------
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunks.current = [];
      transcriptRef.current = "";
      setAudioTranscript("");

      // Start Web Speech API live transcription in parallel if supported
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = speechLang;
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + " ";
          }
          const clean = combined.trim();
          transcriptRef.current = clean;
          setAudioTranscript(clean);
        };

        recognition.onerror = (err) => {
          console.warn("Web Speech API notice:", err.error);
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          // Ignore if already started
        }
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunks.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || "audio/webm";
        const ext = mimeType.includes("ogg") ? "ogg" : mimeType.includes("mp4") ? "mp4" : "webm";
        const audioBlob = new Blob(audioChunks.current, { type: mimeType });
        const voiceFile = new File([audioBlob], `voice_${Date.now()}.${ext}`, { type: mimeType });
        setAudioURL(URL.createObjectURL(voiceFile));
        setAudioFile(voiceFile);

        try {
          await uploadVoiceNote(voiceFile);
        } catch (err) {
          console.warn("Audio background sync:", err);
        }

        // Trigger AI with actual audio buffer + Web Speech API transcript
        triggerAIAnalysis({
          customDesc: description,
          nextAudioFile: voiceFile,
          nextTranscript: transcriptRef.current
        });
      };

      recorder.start();
      setRecording(true);
    } catch {
      alert("Microphone access permission was denied or is not supported.");
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  // ---------------- AI AUTO-CLASSIFICATION & PRIORITY ----------------
  const triggerAIAnalysis = async ({
    customDesc,
    nextImageFiles,
    nextAudioFile,
    nextTranscript
  } = {}) => {
    const textToAnalyze = customDesc !== undefined ? customDesc : description;
    const activeImages = nextImageFiles !== undefined ? nextImageFiles : imageFiles;
    const activeAudio = nextAudioFile !== undefined ? nextAudioFile : audioFile;
    const activeTranscript = nextTranscript !== undefined ? nextTranscript : audioTranscript;

    if (!textToAnalyze && activeImages.length === 0 && !activeAudio && !activeTranscript) return;

    setAiAnalyzing(true);
    try {
      const res = await analyzeWithAI({
        description: textToAnalyze,
        imageFiles: activeImages,
        audioFile: activeAudio,
        imageFilename: activeImages.map((f) => f.name).join(" "),
        audioTranscript: activeTranscript,
        landmark,
        area
      });

      if (res.success && res.analysis) {
        setAiResult(res.analysis);
        if (res.analysis.transcript && !activeTranscript) {
          setAudioTranscript(res.analysis.transcript);
          transcriptRef.current = res.analysis.transcript;
        }
        if (res.analysis.isValidCivicIssue === false) {
          setErrorMessage(
            res.analysis.rejectionReason ||
              "This does not fall under any municipal department. Please check the image you uploaded."
          );
        } else {
          setErrorMessage("");
          if (res.analysis.priority) {
            setUserUrgency(res.analysis.priority);
          }
        }
      }
    } catch (err) {
      console.warn("AI analysis preview error:", err);
    } finally {
      setAiAnalyzing(false);
    }
  };

  // ---------------- SUBMIT REPORT ----------------
  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!description.trim() && imageFiles.length === 0 && !audioFile) {
      setErrorMessage("Please provide at least a photo, voice note, or description before submitting.");
      setScrollToErrorCount((c) => c + 1);
      return;
    }

    if (aiResult?.isValidCivicIssue === false) {
      setErrorMessage(
        aiResult.rejectionReason ||
          "This does not fall under any municipal department. Please check the image you uploaded."
      );
      setScrollToErrorCount((c) => c + 1);
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      const formData = new FormData();
      imageFiles.forEach((file) => formData.append("image", file));
      if (audioFile) formData.append("voiceNote", audioFile);
      formData.append("description", description);
      formData.append("audioTranscript", audioTranscript);
      formData.append("location", geoAddress || location);
      formData.append("landmark", landmark);
      formData.append("area", area);
      formData.append("lat", coords.lat);
      formData.append("lng", coords.lng);
      formData.append("geoSource", geoStatus);
      if (geoAccuracy !== null) {
        formData.append("geoAccuracy", String(geoAccuracy));
      }
      formData.append("reporter_name", citizenName);
      formData.append("reporter_phone", citizenPhone);
      formData.append("userUrgency", userUrgency);

      const res = await reportIssue(formData);
      if (res.success && res.issue) {
        setSubmittedData(res.issue);
        setShowSuccessPopup(true);
      } else {
        if (res.analysis) {
          setAiResult(res.analysis);
        }
        setErrorMessage(res.message || "Unable to submit report right now. Please try again.");
        setScrollToErrorCount((c) => c + 1);
      }
    } catch {
      setErrorMessage("Unable to submit report right now. Please try again.");
      setScrollToErrorCount((c) => c + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />

      {/* POPUP CONFIRMATION MODAL WITH COMPLAINT ID */}
      {submittedData && showSuccessPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowSuccessPopup(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="complaint-submitted-title"
        >
          <div
            className="bg-white border-2 border-green-600 max-w-md w-full p-6 sm:p-8 text-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowSuccessPopup(false)}
              aria-label="Close popup"
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-900 p-1 cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="w-14 h-14 bg-green-100 text-green-700 mx-auto flex items-center justify-center mb-4">
              <CheckCircle2 size={32} />
            </div>

            <span className="text-xs font-bold tracking-widest text-green-700 uppercase bg-green-50 px-3 py-1 border border-green-200 inline-block">
              Complaint Registered
            </span>

            <h2 id="complaint-submitted-title" className="text-2xl font-bold mt-3 text-gray-900">
              Your Complaint Has Been Submitted!
            </h2>

            <p className="mt-2 text-sm text-gray-600">
              Assigned to <strong>{submittedData.department_name}</strong> (Expected response: {submittedData.sla_hours} Hours).
            </p>

            <div className="my-5 bg-green-50 border border-green-200 p-4">
              <span className="text-xs uppercase tracking-wider text-gray-500 block">
                Complaint Tracking ID
              </span>
              <div className="mt-1 flex items-center justify-center gap-2">
                <span className="text-2xl font-extrabold text-green-700 tracking-wide">
                  {submittedData.tracking_id}
                </span>
                {renderCopyIdButton()}
              </div>
              {(submittedData.cluster_count || 1) >= 2 && (
                <p className="mt-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5">
                  {submittedData.cluster_count} similar reports at this location — Priority set to High.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                to="/track"
                className="sa-btn px-5 py-2.5 font-semibold justify-center"
              >
                Track Status <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                onClick={() => setShowSuccessPopup(false)}
                className="sa-btn secondary px-5 py-2.5 font-semibold justify-center"
              >
                OK, View Details
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-4xl mx-auto my-4 sm:my-8 px-4 sm:px-6">
        {/* TOP INLINE SUCCESS CONFIRMATION CARD */}
        {submittedData && (
          <div
            ref={confirmationRef}
            className="bg-white border-2 border-green-600 p-8 shadow-xl mb-10 text-center animate-fadeIn scroll-mt-24"
          >
            <div className="w-16 h-16 bg-green-100 text-green-700 mx-auto flex items-center justify-center rounded-full mb-4">
              <CheckCircle2 size={36} />
            </div>

            <span className="text-xs font-bold tracking-widest text-green-700 uppercase bg-green-50 px-3 py-1 border border-green-200">
              Report Submitted
            </span>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <h2 className="text-3xl font-bold text-gray-900">
                Tracking ID: <span className="text-green-700">{submittedData.tracking_id}</span>
              </h2>
              {renderCopyIdButton()}
            </div>

            <p className="mt-2 text-gray-600 max-w-lg mx-auto">
              Your report has been received and assigned to{" "}
              <strong>{submittedData.department_name}</strong>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6 text-left max-w-2xl mx-auto bg-gray-50 p-4 border border-gray-200">
              <div>
                <span className="text-xs text-gray-500 block">Category</span>
                <span className="font-semibold text-gray-900 capitalize">{submittedData.category}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Assigned Priority</span>
                <span className={`font-semibold ${submittedData.priority === 'High' ? 'text-red-600' : 'text-amber-600'}`}>
                  {submittedData.priority} Urgency
                </span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Expected Response Time</span>
                <span className="font-semibold text-gray-900">{submittedData.sla_hours} Hours</span>
              </div>
              {submittedData.lat != null && submittedData.lng != null && (
                <div className="sm:col-span-3 pt-2 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-gray-600">
                    <strong>Geotagged Coordinates:</strong> {Number(submittedData.lat).toFixed(5)}, {Number(submittedData.lng).toFixed(5)}
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${submittedData.lat},${submittedData.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-green-700 font-semibold hover:underline"
                  >
                    View Geotag on Map ↗
                  </a>
                </div>
              )}
              {(submittedData.cluster_count || 1) >= 2 && (
                <div className="sm:col-span-3 pt-2 border-t border-red-200 text-xs text-red-700 font-semibold">
                  Multiple Reports: {submittedData.cluster_count} reports from this location — marked as High priority.
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-4 mt-6">
              <Link
                to="/track"
                className="sa-btn px-6 py-3 font-semibold flex items-center gap-2"
              >
                Track Your Report Status <ArrowRight size={18} />
              </Link>
              <button
                type="button"
                onClick={handleResetReport}
                className="sa-btn secondary px-6 py-3 font-semibold"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        )}

        <div className="bg-white border border-gray-200 shadow-sm p-4 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 sm:pb-6 border-b border-gray-200 mb-6 sm:mb-8 gap-3 sm:gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Report a Civic Issue</h1>
              <p className="text-sm text-gray-500 mt-1">
                Citizen Reporter: <strong>{citizenName}</strong>
              </p>
            </div>
            <div
              className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 border ${
                aiStatus?.multimodalEnabled
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
              title={
                aiStatus?.multimodalEnabled
                  ? `Active: ${aiStatus.activeProviders.join(", ")}`
                  : "No cloud/local LLM key configured; using offline keyword fallback"
              }
            >
              <Sparkles size={16} />
              {aiStatus?.multimodalEnabled
                ? `AI Vision & Audio Active (${aiStatus.activeProviders[0]})`
                : "Offline Keyword Fallback Active"}
            </div>
          </div>

          {errorMessage && (
            <div
              ref={errorBannerRef}
              role="alert"
              className="mb-6 p-4 bg-red-50 border-2 border-red-500 text-red-800 text-sm flex items-start gap-3 scroll-mt-24 shadow-sm"
            >
              <AlertTriangle size={20} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {aiResult?.isValidCivicIssue === false
                    ? "Report Not Raised — Does Not Fall Under Any Municipal Department"
                    : "Unable to Submit Report"}
                </p>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitReport} className="space-y-8">
            {/* 1. MEDIA UPLOAD: PHOTO & VOICE */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* PHOTO UPLOAD (UP TO 3 PHOTOS) */}
              <div>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <label className="font-semibold text-gray-900 flex items-center gap-2">
                    <Camera size={18} className="text-green-700" /> Upload Photo Evidence
                  </label>
                  <span className="text-xs font-semibold text-gray-500">
                    {imageFiles.length}/{MAX_PHOTOS} photos
                  </span>
                </div>
                <div
                  onClick={() => {
                    if (imageFiles.length < MAX_PHOTOS) {
                      photoInputRef.current?.click();
                    }
                  }}
                  className={`border-2 border-dashed transition p-4 text-center relative min-h-[190px] flex flex-col justify-center items-center ${
                    imageFiles.length < MAX_PHOTOS ? "cursor-pointer" : ""
                  } ${
                    aiResult?.isValidCivicIssue === false && imagePreviews.length > 0
                      ? "border-red-400 bg-red-50/50 hover:border-red-600"
                      : "border-gray-300 bg-gray-50 hover:border-green-600"
                  }`}
                >
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                  {imagePreviews.length === 0 ? (
                    <>
                      <div className="w-12 h-12 bg-white rounded-full border border-gray-200 flex items-center justify-center text-gray-500 mb-2 shadow-sm">
                        <Camera size={22} />
                      </div>
                      <p className="font-medium text-sm text-gray-700">Capture or Upload Photos</p>
                      <p className="text-xs text-gray-400 mt-1 mb-3">Up to 3 photos • JPEG, PNG, WebP up to 10MB each</p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCameraOpen(true);
                          }}
                          className="sa-btn px-3 py-2 text-xs font-semibold"
                        >
                          <Camera size={14} /> Open Camera
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            photoInputRef.current?.click();
                          }}
                          className="sa-btn secondary px-3 py-2 text-xs font-semibold"
                        >
                          Choose Gallery
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full">
                      <div className="grid grid-cols-3 gap-2">
                        {imagePreviews.map((src, idx) => (
                          <div key={src} className="relative bg-white border border-gray-200 rounded p-1">
                            <button
                              type="button"
                              onClick={(e) => handleRemoveImage(e, idx)}
                              title={`Remove photo ${idx + 1}`}
                              className="absolute -top-2 -right-2 z-10 bg-white border border-gray-300 rounded-full p-1 text-gray-600 hover:text-red-600 shadow-sm cursor-pointer"
                            >
                              <X size={12} />
                            </button>
                            <img
                              src={src}
                              alt={`Preview ${idx + 1}`}
                              className="w-full h-24 object-cover rounded"
                            />
                          </div>
                        ))}
                        {imagePreviews.length < MAX_PHOTOS && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCameraOpen(true);
                            }}
                            className="border-2 border-dashed border-gray-300 hover:border-green-600 rounded flex flex-col items-center justify-center h-[106px] text-gray-500 hover:text-green-700 bg-white/70 text-xs font-medium cursor-pointer"
                          >
                            <Camera size={18} className="mb-1" />
                            + Camera / Add
                          </button>
                        )}
                      </div>
                      {aiResult?.isValidCivicIssue === false ? (
                        <span className="text-xs text-red-700 font-semibold mt-3 block">
                          ✗ Not a municipal civic issue — remove or upload valid photos
                        </span>
                      ) : (
                        <span className="text-xs text-green-700 font-semibold mt-3 block">
                          ✓ {imagePreviews.length} photo{imagePreviews.length > 1 ? "s" : ""} attached
                          {imagePreviews.length < MAX_PHOTOS ? " (You can add up to 3)" : " (Maximum reached)"}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {photoLimitNotice && (
                  <p className="text-xs text-amber-700 mt-1.5 font-medium">{photoLimitNotice}</p>
                )}
              </div>

              {/* VOICE RECORDING + WEB SPEECH API */}
              <div>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <label className="font-semibold text-gray-900 flex items-center gap-2">
                    <Mic size={18} className="text-green-700" /> Voice Note Description (Optional)
                  </label>
                  <select
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value)}
                    disabled={recording}
                    aria-label="Speech transcription language"
                    className="text-xs border border-gray-300 bg-white px-2 py-1 text-gray-700"
                  >
                    <option value="en-IN">English (India)</option>
                    <option value="hi-IN">Hindi (India)</option>
                  </select>
                </div>
                <div className="border border-gray-200 p-5 bg-gray-50 min-h-[190px] flex flex-col justify-between gap-3">
                  <p className="text-xs text-gray-500">
                    {speechSupported
                      ? "Speak in Hindi or English to describe the issue."
                      : "Record a short voice note describing the issue."}
                  </p>

                  {!recording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="w-full bg-red-600 text-white py-2.5 px-4 font-semibold flex items-center justify-center gap-2 hover:bg-red-700 transition cursor-pointer"
                    >
                      <Mic size={18} /> Record Voice Note
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="w-full bg-gray-900 text-white py-2.5 px-4 font-semibold flex items-center justify-center gap-2 animate-pulse cursor-pointer"
                    >
                      <Square size={18} /> Stop Recording
                    </button>
                  )}

                  {(audioTranscript || recording) && (
                    <div className="bg-white border border-gray-200 p-2.5 text-xs text-gray-700">
                      <span className="font-semibold text-green-700 block mb-1">
                        {recording ? "Listening (Live Speech-to-Text)..." : "Voice Transcript:"}
                      </span>
                      <p className="italic">
                        {audioTranscript || "Speak clearly into your microphone..."}
                      </p>
                    </div>
                  )}

                  {audioURL && (
                    <div>
                      <audio controls src={audioURL} className="w-full h-10" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. ISSUE DESCRIPTION */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-semibold text-gray-900">
                  Detailed Description <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => triggerAIAnalysis({ customDesc: description })}
                  className="text-xs text-green-700 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                >
                  <RefreshCw size={12} /> Refresh Suggestion
                </button>
              </div>
              <textarea
                rows={3}
                required={imageFiles.length === 0 && !audioFile && !audioTranscript.trim()}
                placeholder="E.g., Huge dangerous pothole in the middle of Cantt Road right outside the railway colony entrance causing motorbike skids."
                value={description}
                onChange={(e) => {
                  const val = e.target.value;
                  setDescription(val);
                  if (val.length > 0 && val.length % 20 === 0) {
                    triggerAIAnalysis({ customDesc: val });
                  }
                }}
                className="sa-input w-full"
              />
            </div>

            {/* 3. AI LIVE ANALYSIS CARD (Image 0 & Image 1 requirement) */}
            <div
              className={`border p-5 ${
                aiResult?.isValidCivicIssue === false
                  ? "border-red-300 bg-red-50/70"
                  : "border-green-200 bg-green-50/60"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {aiResult?.isValidCivicIssue === false ? (
                    <AlertTriangle className="text-red-600" size={20} />
                  ) : (
                    <Sparkles className="text-green-700" size={20} />
                  )}
                  <h3 className="font-bold text-gray-900 text-sm tracking-wide uppercase">
                    Suggested Department &amp; Details
                  </h3>
                </div>
                {aiAnalyzing && (
                  <span className="text-xs text-green-800 flex items-center gap-1 font-medium animate-pulse">
                    <Loader2 size={14} className="animate-spin" /> Analyzing input...
                  </span>
                )}
              </div>

              {aiResult ? (
                aiResult.isValidCivicIssue === false ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 font-semibold border bg-red-100 text-red-800 border-red-300">
                        Not Under Any Municipal Department
                      </span>
                    </div>

                    <div className="bg-white border border-red-200 p-4 text-sm text-red-800 space-y-1.5">
                      <p className="font-bold">
                        This does not fall under any municipal department. Please check the image you uploaded.
                      </p>
                      {aiResult.rejectionReason && (
                        <p className="text-xs text-red-700">{aiResult.rejectionReason}</p>
                      )}
                      {aiResult.visualFindings && (
                        <p className="text-xs text-gray-700 pt-1">
                          <strong>Image Summary:</strong> {aiResult.visualFindings}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 border border-green-100">
                      <div>
                        <span className="text-xs text-gray-500 block">Category</span>
                        <span className="font-bold text-green-800 capitalize">{aiResult.category}</span>
                      </div>

                      <div>
                        <span className="text-xs text-gray-500 block">Urgency</span>
                        <span className={`font-bold ${aiResult.priority === 'High' ? 'text-red-600' : 'text-amber-600'}`}>
                          {aiResult.priority}
                        </span>
                      </div>

                      <div>
                        <span className="text-xs text-gray-500 block">Department</span>
                        <span className="font-semibold text-gray-900 text-xs">
                          {aiResult.routing?.department_name}
                        </span>
                      </div>
                    </div>

                    {aiResult.visualFindings && (
                      <p className="text-xs text-gray-700 bg-white p-2.5 border border-green-100">
                        <strong>Image Summary:</strong> {aiResult.visualFindings}
                      </p>
                    )}

                    {aiResult.transcript && (
                      <p className="text-xs text-gray-700 bg-white p-2.5 border border-green-100">
                        <strong>Audio Transcript:</strong> "{aiResult.transcript}"
                      </p>
                    )}

                    <p className="text-xs text-gray-600 leading-relaxed italic">
                      "{aiResult.aiAnalysis}"
                    </p>
                  </div>
                )
              ) : (
                <p className="text-xs text-gray-600">
                  Type a description or upload a photo to see live AI categorization, severity scoring, and automated department routing recommendations.
                </p>
              )}

              {/* CITIZEN SET URGENCY LEVEL (Use Case Diagram <<extend>>) */}
              {aiResult?.isValidCivicIssue !== false && (
                <div className="mt-4 pt-3 border-t border-green-200 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-gray-800">
                    Citizen Verified Urgency Level:
                  </span>
                  {["Low", "Medium", "High"].map((lvl) => (
                    <label key={lvl} className="flex items-center gap-1 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name="urgency"
                        value={lvl}
                        checked={userUrgency === lvl}
                        onChange={(e) => setUserUrgency(e.target.value)}
                      />
                      <span className={`font-medium ${lvl === 'High' ? 'text-red-700' : lvl === 'Medium' ? 'text-amber-700' : 'text-green-700'}`}>
                        {lvl}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* 4. GEOGRAPHIC LOCATION & INTERACTIVE GEOTAG MAP */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-semibold text-gray-900 flex items-center gap-2">
                  <MapPin size={18} className="text-green-700" /> Geographic Coordinates & Geotag
                </label>
                <button
                  type="button"
                  onClick={detectLocation}
                  disabled={geoStatus === "detecting"}
                  className="text-xs text-green-700 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                >
                  <RefreshCw size={12} className={geoStatus === "detecting" ? "animate-spin" : ""} />
                  {geoStatus === "detecting" ? "Detecting GPS..." : "Capture Live GPS"}
                </button>
              </div>

              {geoError && (
                <div className="mb-3 p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{geoError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="text-xs text-gray-600 block mb-1">Area / Locality</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sector 4, Civil Lines, Main Market"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="sa-input"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-600 block mb-1">Nearest Landmark</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Near St. Johns School, DLW Gate"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="sa-input"
                  />
                </div>
              </div>

              {/* Interactive Leaflet Geotag Map (Click anywhere to adjust exact pin) */}
              <div className="border border-gray-200 overflow-hidden">
                <div className="h-60 sm:h-56 w-full relative z-0">
                  <MapContainer
                    center={[coords.lat, coords.lng]}
                    zoom={16}
                    scrollWheelZoom={false}
                    style={{ height: "100%", width: "100%" }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <GeotagMapController coords={coords} onSelectPin={handleMapPinSelect} />
                    <CircleMarker
                      center={[coords.lat, coords.lng]}
                      radius={16}
                      pathOptions={{ color: "#15803d", fillColor: "#22c55e", fillOpacity: 0.2, weight: 1 }}
                    />
                    <CircleMarker
                      center={[coords.lat, coords.lng]}
                      radius={7}
                      pathOptions={{ color: "#ffffff", fillColor: "#15803d", fillOpacity: 1, weight: 2 }}
                    >
                      <Popup>
                        <div className="text-xs">
                          <strong>Issue Geotag Pin</strong>
                          <br />
                          {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                        </div>
                      </Popup>
                    </CircleMarker>
                  </MapContainer>
                </div>
                <div className="bg-gray-100 px-4 py-2.5 text-xs text-gray-700 flex flex-wrap justify-between items-center gap-2">
                  <div className="space-y-0.5">
                    <span className="font-mono font-semibold block">
                      GPS: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                      {geoAccuracy !== null ? ` (±${geoAccuracy}m)` : ""}
                    </span>
                    {geoAddress && (
                      <span className="text-[11px] text-gray-500 block truncate max-w-md" title={geoAddress}>
                        {geoAddress}
                      </span>
                    )}
                    <span className="text-[11px] text-gray-400 block">
                      Tip: Click anywhere on the map to fine-tune the geotag pin.
                    </span>
                  </div>
                  {geoStatus === "captured" ? (
                    <span className="text-green-700 font-semibold bg-green-50 border border-green-200 px-2.5 py-1">
                      ✓ Live GPS Geotag Captured
                    </span>
                  ) : geoStatus === "manual" ? (
                    <span className="text-green-700 font-semibold bg-green-50 border border-green-200 px-2.5 py-1">
                      ✓ Map Pin Geotag Attached
                    </span>
                  ) : geoStatus === "detecting" ? (
                    <span className="text-blue-700 font-semibold bg-blue-50 border border-blue-200 px-2.5 py-1">
                      Acquiring Live GPS...
                    </span>
                  ) : (
                    <span className="text-amber-800 font-semibold bg-amber-50 border border-amber-200 px-2.5 py-1">
                      Fallback Coordinates (Click Map to Pin)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={submitting || aiAnalyzing}
                className={`w-full sa-btn py-4 justify-center text-base font-bold tracking-wide transition shadow-sm ${
                  aiResult?.isValidCivicIssue === false ? "!bg-red-600 hover:!bg-red-700" : ""
                }`}
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 size={20} className="animate-spin" /> Dispatching to Municipal Department...
                  </span>
                ) : aiAnalyzing ? (
                  <span className="flex items-center gap-2">
                    <Loader2 size={20} className="animate-spin" /> Analyzing Uploaded Evidence...
                  </span>
                ) : aiResult?.isValidCivicIssue === false ? (
                  <span className="flex items-center gap-2">
                    <AlertTriangle size={20} /> Check Uploaded Image — Does Not Fall Under Any Department
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <ShieldCheck size={20} /> Submit Civic Report to Municipal Authority
                  </span>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>

      <LiveCameraModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => attachImageFiles([file])}
        onFallbackNativeCamera={() => {
          setCameraOpen(false);
          cameraInputRef.current?.click();
        }}
      />

      <Footer />
    </>
  );
}
