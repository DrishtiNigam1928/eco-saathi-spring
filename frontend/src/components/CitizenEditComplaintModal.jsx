import { useState, useRef } from "react";
import { X, Save, AlertTriangle, Camera } from "lucide-react";
import { editCitizenIssue, resolveMediaUrl } from "../services/api";

const MAX_PHOTOS = 3;

function getInitialRawUrls(issue) {
  if (!issue) return [];
  if (Array.isArray(issue.image_urls) && issue.image_urls.length > 0) {
    return issue.image_urls.filter(Boolean);
  }
  if (typeof issue.image_urls === "string" && issue.image_urls.trim()) {
    try {
      const parsed = JSON.parse(issue.image_urls);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.filter(Boolean);
    } catch {
      // Fallback below
    }
  }
  return issue.image_url ? [issue.image_url] : [];
}

export default function CitizenEditComplaintModal({ issue, onClose, onSaved }) {
  const [description, setDescription] = useState(issue?.description || "");
  const [area, setArea] = useState(issue?.area || "");
  const [landmark, setLandmark] = useState(issue?.landmark || "");
  const [priority, setPriority] = useState(issue?.priority || "Medium");

  const initialUrls = getInitialRawUrls(issue);
  const [keptUrls, setKeptUrls] = useState(initialUrls);
  const [newFiles, setNewFiles] = useState([]);
  const [newPreviews, setNewPreviews] = useState([]);
  const [imagesEdited, setImagesEdited] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  if (!issue) return null;

  const totalPhotos = keptUrls.length + newFiles.length;

  const handleAddPhotos = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const remaining = MAX_PHOTOS - totalPhotos;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed per complaint.`);
      return;
    }

    const accepted = picked.slice(0, remaining);
    if (picked.length > remaining) {
      setError(`Maximum ${MAX_PHOTOS} photos allowed. Only the first ${remaining} new photo(s) were added.`);
    } else {
      setError("");
    }

    setNewFiles((prev) => [...prev, ...accepted]);
    setNewPreviews((prev) => [...prev, ...accepted.map((f) => URL.createObjectURL(f))]);
    setImagesEdited(true);
  };

  const handleRemoveKept = (indexToRemove) => {
    setKeptUrls((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setImagesEdited(true);
    setError("");
  };

  const handleRemoveNew = (indexToRemove) => {
    const url = newPreviews[indexToRemove];
    if (url) URL.revokeObjectURL(url);
    setNewFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setNewPreviews((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setImagesEdited(true);
    setError("");
  };

  const handleClose = () => {
    newPreviews.forEach((u) => URL.revokeObjectURL(u));
    onClose();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Complaint description cannot be empty.");
      return;
    }

    const reporterPhone = localStorage.getItem("citizenPhone") || "";
    setSaving(true);
    setError("");
    try {
      const res = await editCitizenIssue(issue.id || issue.tracking_id, {
        reporter_phone: reporterPhone,
        description: description.trim(),
        area: area.trim(),
        landmark: landmark.trim(),
        priority,
        imagesEdited,
        keptImageUrls: keptUrls,
        newImageFiles: newFiles
      });
      if (res?.success && res.issue) {
        newPreviews.forEach((u) => URL.revokeObjectURL(u));
        onSaved(res.issue);
      } else {
        setError(res?.message || "Unable to update complaint.");
      }
    } catch {
      setError("Network error while updating your complaint.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto border border-gray-300 shadow-2xl p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close edit modal"
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-700 cursor-pointer"
        >
          <X size={20} />
        </button>

        <span className="text-[11px] font-mono font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200">
          {issue.tracking_id}
        </span>
        <h2 className="text-xl font-bold text-gray-900 mt-2 mb-4">Edit Your Complaint</h2>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-300 text-red-700 text-xs flex items-start gap-2">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* PHOTO EVIDENCE EDITOR (UP TO 3 PHOTOS) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-gray-700">
                Complaint Photos ({totalPhotos}/{MAX_PHOTOS})
              </label>
              {totalPhotos < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Camera size={13} /> + Add Photo
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleAddPhotos}
              className="hidden"
            />

            {totalPhotos === 0 ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-green-600 bg-gray-50 p-4 text-center cursor-pointer"
              >
                <Camera size={20} className="mx-auto text-gray-500 mb-1" />
                <span className="text-xs font-medium text-gray-600">
                  Click to upload up to {MAX_PHOTOS} civic issue photos
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 bg-gray-50 p-2 border border-gray-200">
                {keptUrls.map((rawUrl, idx) => (
                  <div key={`kept-${rawUrl}-${idx}`} className="relative bg-white border border-gray-200 p-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveKept(idx)}
                      title="Remove photo"
                      className="absolute -top-2 -right-2 z-10 bg-white border border-gray-300 rounded-full p-1 text-gray-600 hover:text-red-600 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                    <img
                      src={resolveMediaUrl(rawUrl)}
                      alt={`Existing ${idx + 1}`}
                      className="w-full h-20 object-cover"
                    />
                  </div>
                ))}

                {newPreviews.map((previewUrl, idx) => (
                  <div key={`new-${previewUrl}`} className="relative bg-white border border-green-400 p-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveNew(idx)}
                      title="Remove new photo"
                      className="absolute -top-2 -right-2 z-10 bg-white border border-gray-300 rounded-full p-1 text-gray-600 hover:text-red-600 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                    <img
                      src={previewUrl}
                      alt={`New ${idx + 1}`}
                      className="w-full h-20 object-cover"
                    />
                  </div>
                ))}

                {totalPhotos < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 hover:border-green-600 flex flex-col items-center justify-center h-[88px] text-gray-500 hover:text-green-700 bg-white text-[11px] font-medium cursor-pointer"
                  >
                    <Camera size={16} className="mb-1" />
                    + Add
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Complaint Description
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="sa-input text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Area / Locality
              </label>
              <input
                type="text"
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="sa-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nearest Landmark
              </label>
              <input
                type="text"
                required
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="sa-input text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Urgency Level
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="sa-input text-sm"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className="sa-btn secondary px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="sa-btn px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Save size={14} /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
