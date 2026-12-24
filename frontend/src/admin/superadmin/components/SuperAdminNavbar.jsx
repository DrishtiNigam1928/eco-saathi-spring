import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Menu } from "lucide-react";
import BackButton from "../../../components/BackButton";

export default function SuperAdminNavbar({ onToggleSidebar }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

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
    setOpen(false);
    navigate("/");
  }

  return (
    <header className="h-16 bg-[var(--white)] px-4 sm:px-6 lg:px-8 flex justify-between items-center border-b border-[var(--border)]">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer shrink-0"
          >
            <Menu size={18} />
          </button>
        )}
        <BackButton fallbackTo="/superadmin/dashboard" />
        <h2 className="text-sm sm:text-lg lg:text-xl font-bold text-[var(--primary-blue)] truncate">
          Eco-Saathi — Super Admin
        </h2>
      </div>

      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="sa-btn px-3 py-2 text-xs font-semibold flex items-center gap-2"
          aria-label="Super Admin menu"
        >
          <Shield size={15} />
          <span className="hidden sm:inline">Super Admin</span>
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-40 bg-[var(--white)] border border-[var(--border)] p-2 z-50">
            <p className="px-3 py-2 text-sm text-gray-700 cursor-pointer">Profile</p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left px-3 py-2 text-sm text-red-600 cursor-pointer hover:bg-red-50"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
