import { Navigate } from "react-router-dom";

function getSessionFlags() {
  const isSuperAdmin = localStorage.getItem("superAdminAuth") === "true";
  let deptUser = null;
  try {
    const raw = localStorage.getItem("deptUser");
    deptUser = raw ? JSON.parse(raw) : null;
  } catch {
    deptUser = null;
  }
  const isDeptAdmin = localStorage.getItem("deptAuth") === "true" && Boolean(deptUser?.department_id);
  const isCitizen = !isSuperAdmin && !isDeptAdmin && Boolean(localStorage.getItem("citizenName"));
  return { isSuperAdmin, isDeptAdmin, isCitizen };
}

export function RequireSuperAdmin({ children }) {
  const { isSuperAdmin, isDeptAdmin, isCitizen } = getSessionFlags();
  if (isSuperAdmin) return children;
  if (isCitizen) return <Navigate to="/dashboard" replace />;
  if (isDeptAdmin) return <Navigate to="/dept/dashboard" replace />;
  return <Navigate to="/superadmin/login" replace />;
}

export function RequireDeptAdmin({ children }) {
  const { isSuperAdmin, isDeptAdmin, isCitizen } = getSessionFlags();
  if (isDeptAdmin) return children;
  if (isCitizen) return <Navigate to="/dashboard" replace />;
  if (isSuperAdmin) return <Navigate to="/superadmin/dashboard" replace />;
  return <Navigate to="/dept/login" replace />;
}

export function RequireDepartmentPortal({ children }) {
  const { isSuperAdmin, isDeptAdmin, isCitizen } = getSessionFlags();
  if (isSuperAdmin || isDeptAdmin) return children;
  if (isCitizen) return <Navigate to="/dashboard" replace />;
  return <Navigate to="/dept/login" replace />;
}
