import { NavLink } from "react-router-dom";
import { Home, ClipboardList, Layers, PieChart, Settings } from "lucide-react";

export default function DeptAdminSidebar({ onNavigate }) {
  let deptUser = null;
  try {
    const raw = localStorage.getItem("deptUser");
    deptUser = raw ? JSON.parse(raw) : null;
  } catch {
    deptUser = null;
  }

  return (
    <div className="w-64 h-full bg-[var(--white)] border-r border-[var(--border)] flex flex-col">
      <div className="p-6 border-b border-[var(--border)]">
        <div className="w-14 h-14 bg-[var(--primary-blue)] mx-auto square-avatar flex items-center justify-center text-white font-bold text-lg">
          DA
        </div>
        <p className="text-center mt-3 font-semibold text-gray-900">
          {deptUser?.name || "Department Admin"}
        </p>
        <p className="text-center text-xs text-[var(--soft-text)] mt-0.5">
          {deptUser?.department_name || "Municipal Department"}
        </p>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        <NavItem
          to="/dept/dashboard"
          icon={<Home size={18} className="shrink-0" />}
          label="Dashboard"
          onClick={onNavigate}
        />
        <NavItem
          to="/dept/issues"
          icon={<ClipboardList size={18} className="shrink-0" />}
          label="Issue Management"
          onClick={onNavigate}
        />
        <NavItem
          to="/dept/departments"
          icon={<Layers size={18} className="shrink-0" />}
          label="My Department"
          onClick={onNavigate}
        />
        <NavItem
          to="/dept/reports"
          icon={<PieChart size={18} className="shrink-0" />}
          label="Reports"
          onClick={onNavigate}
        />
        <NavItem
          to="/dept/settings"
          icon={<Settings size={18} className="shrink-0" />}
          label="Settings"
          onClick={onNavigate}
        />
      </nav>
    </div>
  );
}

function NavItem({ to, icon, label, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `sa-nav-item text-sm font-medium ${isActive ? "active" : ""}`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}
