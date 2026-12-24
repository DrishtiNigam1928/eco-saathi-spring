import { NavLink, useNavigate } from "react-router-dom";
import { Home, ClipboardList, Layers, UserCog, LogOut } from "lucide-react";

export default function SuperAdminSidebar({ onNavigate }) {
  const navigate = useNavigate();

  function handleLogout(e) {
    e.preventDefault();
    const ok = window.confirm("Are you sure you want to logout?");
    if (!ok) return;
    localStorage.removeItem("ecoToken");
    localStorage.removeItem("superAdminAuth");
    localStorage.removeItem("citizenName");
    localStorage.removeItem("deptAuth");
    if (onNavigate) onNavigate();
    navigate("/");
  }

  return (
    <div className="w-64 h-full bg-[var(--white)] border-r border-[var(--border)] flex flex-col">
      {/* Profile Section */}
      <div className="p-6 border-b border-[var(--border)]">
        <div className="w-14 h-14 bg-[var(--primary-blue)] mx-auto square-avatar flex items-center justify-center text-white font-bold">
          SA
        </div>
        <p className="text-center mt-3 font-semibold">Super Admin</p>
        <p className="text-center text-sm text-[var(--soft-text)]">
          +91 •••••• 43210
        </p>
      </div>

      {/* Menu */}
      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
        <NavItem
          to="/superadmin/dashboard"
          icon={<Home size={18} className="shrink-0" />}
          label="Dashboard"
          onClick={onNavigate}
        />
        <NavItem
          to="/superadmin/issues"
          icon={<ClipboardList size={18} className="shrink-0" />}
          label="Issue Management"
          onClick={onNavigate}
        />
        <NavItem
          to="/superadmin/departments"
          icon={<Layers size={18} className="shrink-0" />}
          label="Departments"
          onClick={onNavigate}
        />
        <NavItem
          to="/superadmin/create-admin"
          icon={<UserCog size={18} className="shrink-0" />}
          label="Create Dept Admin"
          onClick={onNavigate}
        />
      </nav>

      {/* Logout button bottom */}
      <div className="px-4 py-4 border-t border-[var(--border)]">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 text-red-600 font-medium py-1.5 cursor-pointer"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </div>
  );
}

/* ---- REUSABLE COMPONENT ---- */
function NavItem({ to, icon, label, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `sa-nav-item text-sm font-medium ${
          isActive ? "sa-nav-item active" : ""
        }`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}
