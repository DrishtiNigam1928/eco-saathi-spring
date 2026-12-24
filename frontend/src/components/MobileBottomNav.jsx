import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, Camera, Search, User, Download, X } from "lucide-react";

const HIDDEN_PREFIXES = [
  "/dept",
  "/superadmin",
  "/department",
  "/departments",
  "/login",
  "/signup"
];

export default function MobileBottomNav() {
  const location = useLocation();
  const [installPrompt, setInstallPrompt] = useState(() =>
    typeof window !== "undefined" ? window.__pwaInstallPrompt || null : null
  );
  const [dismissedInstall, setDismissedInstall] = useState(() => {
    try {
      return sessionStorage.getItem("pwaInstallDismissed") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__pwaInstallPrompt = e;
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      window.__pwaInstallPrompt = null;
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const hideNav = HIDDEN_PREFIXES.some((prefix) =>
    location.pathname.startsWith(prefix)
  );
  if (hideNav) return null;

  const isCitizenSignedIn = Boolean(localStorage.getItem("citizenName"));
  const portalPath = isCitizenSignedIn ? "/dashboard" : "/login";

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    setInstallPrompt(null);
  };

  const handleDismiss = () => {
    setDismissedInstall(true);
    try {
      sessionStorage.setItem("pwaInstallDismissed", "true");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      {installPrompt && !dismissedInstall && (
        <div className="md:hidden fixed bottom-[64px] left-2 right-2 z-40 bg-green-800 text-white px-3 py-2.5 border border-green-900 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold leading-tight truncate">
              Install Eco-Saathi App
            </p>
            <p className="text-[11px] text-green-100 leading-tight truncate">
              Quick civic reporting from your home screen
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="bg-white text-green-800 px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download size={13} /> Install
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="p-1 text-green-100 hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
      >
        <MobileTab to="/" icon={Home} label="Home" end />
        <MobileTab to="/report" icon={Camera} label="Report" highlight />
        <MobileTab to="/track" icon={Search} label="Track" />
        <MobileTab
          to={portalPath}
          icon={User}
          label={isCitizenSignedIn ? "Portal" : "Login"}
        />
      </nav>
    </>
  );
}

function MobileTab({ to, icon, label, end = false, highlight = false }) {
  const Icon = icon;
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center py-2.5 px-1 text-[11px] font-semibold transition min-h-[56px] ${
          isActive
            ? "text-green-700 bg-green-50 border-t-2 border-green-700"
            : highlight
              ? "text-green-800"
              : "text-gray-600"
        }`
      }
    >
      <Icon size={19} className="mb-0.5 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}
