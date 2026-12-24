import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function BackButton({ fallbackTo = "/", label = "Back", className = "" }) {
  const navigate = useNavigate();

  const handleGoBack = () => {
    const historyIdx = window.history?.state?.idx;
    if (typeof historyIdx === "number" ? historyIdx > 0 : window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoBack}
      aria-label="Go back to previous page"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-green-50 hover:text-green-800 border border-gray-300 hover:border-green-600 transition cursor-pointer ${className}`}
    >
      <ArrowLeft size={14} />
      <span>{label}</span>
    </button>
  );
}
