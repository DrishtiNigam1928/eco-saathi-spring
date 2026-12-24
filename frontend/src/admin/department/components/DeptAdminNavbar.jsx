import { useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";
import BackButton from "../../../components/BackButton";

export default function DeptAdminNavbar({ onToggleSidebar }) {
  const navigate = useNavigate();

  let deptUser = null;
  try {
    const raw = localStorage.getItem("deptUser");
    deptUser = raw ? JSON.parse(raw) : null;
  } catch {
    deptUser = null;
  }

  function handleLogout() {
    const ok = window.confirm("Are you sure you want to logout?");
    if (!ok) return;
    localStorage.removeItem("ecoToken");
    localStorage.removeItem("superAdminAuth");
    localStorage.removeItem("superAdminUser");
    localStorage.removeItem("citizenName");
    localStorage.removeItem("deptAuth");
    localStorage.removeItem("deptUser");
    localStorage.removeItem("userRole");
    navigate("/");
  }

  return (
    <header className="h-16 bg-[var(--white)] px-4 sm:px-6 lg:px-8 flex justify-between items-center border-b border-[var(--border)]">
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            <Menu size={18} />
          </button>
        )}
        <BackButton fallbackTo="/dept/dashboard" />
        <h2 className="text-base sm:text-lg font-semibold text-[var(--primary-blue)] truncate">
          {deptUser?.department_name || "Department Admin Dashboard"}
        </h2>
      </div>

      <button type="button" onClick={handleLogout} className="sa-btn text-xs sm:text-sm font-semibold shrink-0">
        Logout
      </button>
    </header>
  );
}
