import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Search,
  Download,
  RefreshCw,
  MapPin,
  Eye,
  X,
  UserCheck,
  ShieldCheck,
  Clock
} from "lucide-react";
import DeptAdminLayout from "../components/DeptAdminLayout";
import {
  getIssues,
  getIssueById,
  getIssueImageUrls,
  resolveMediaUrl
} from "../../../services/api";

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeCsv(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function DeptReports() {
  const navigate = useNavigate();
  const [deptUser] = useState(() => {
    try {
      const raw = localStorage.getItem("deptUser");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [allIssues, setAllIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [timeline, setTimeline] = useState([]);

  const loadIssues = useCallback(async () => {
    if (!deptUser?.department_id) return;
    setLoading(true);
    try {
      const res = await getIssues({ department_id: deptUser.department_id });
      if (res?.success) {
        setAllIssues(res.issues || []);
      }
    } catch (err) {
      console.error("Failed to load resolved reports:", err);
    } finally {
      setLoading(false);
    }
  }, [deptUser?.department_id]);

  useEffect(() => {
    const ok = localStorage.getItem("deptAuth") === "true";
    if (!ok || !deptUser?.department_id) {
      navigate("/dept/login");
      return;
    }
    loadIssues();
  }, [navigate, deptUser?.department_id, loadIssues]);

  const resolvedIssues = useMemo(
    () =>
      allIssues.filter(
        (it) => String(it.status || "").toLowerCase() === "resolved"
      ),
    [allIssues]
  );

  const filteredResolved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return resolvedIssues;
    return resolvedIssues.filter(
      (it) =>
        (it.tracking_id && it.tracking_id.toLowerCase().includes(q)) ||
        (it.title && it.title.toLowerCase().includes(q)) ||
        (it.area && it.area.toLowerCase().includes(q)) ||
        (it.landmark && it.landmark.toLowerCase().includes(q)) ||
        (it.assigned_staff && it.assigned_staff.toLowerCase().includes(q)) ||
        (it.resolution_remarks &&
          it.resolution_remarks.toLowerCase().includes(q))
    );
  }, [resolvedIssues, searchQuery]);

  const totalCount = allIssues.length;
  const resolvedCount = resolvedIssues.length;
  const verifiedProofCount = resolvedIssues.filter((it) =>
    Boolean(it.resolution_image_url)
  ).length;
  const resolutionRate =
    totalCount > 0 ? `${Math.round((resolvedCount / totalCount) * 100)}%` : "0%";

  const openProofModal = async (issue) => {
    setSelected(issue);
    setTimeline([]);
    try {
      const res = await getIssueById(issue.tracking_id || issue.id);
      if (res?.success) {
        if (res.issue) setSelected(res.issue);
        setTimeline(res.timeline || []);
      }
    } catch (err) {
      console.error("Failed to load issue timeline:", err);
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      "Tracking ID",
      "Title",
      "Category",
      "Priority",
      "Area",
      "Landmark",
      "Assigned Staff",
      "Resolution Remarks",
      "AI Verification",
      "Reported At",
      "Resolved At"
    ];
    const rows = filteredResolved.map((it) => [
      it.tracking_id,
      it.title,
      it.category,
      it.priority,
      it.area,
      it.landmark,
      it.assigned_staff || "Department Team",
      it.resolution_remarks || "",
      it.resolution_ai_verification || "",
      it.created_at || "",
      it.updated_at || ""
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsv).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resolved-issues-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DeptAdminLayout>
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Resolved Issues Report
            </h1>
            <p className="text-xs sm:text-sm text-[var(--soft-text)] mt-1">
              Completed and verified complaints for{" "}
              <strong>{deptUser?.department_name || "your department"}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadIssues}
              disabled={loading}
              className="sa-btn secondary px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw
                size={14}
                className={loading ? "animate-spin" : ""}
              />{" "}
              Refresh
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredResolved.length === 0}
              className="sa-btn px-3 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Download size={14} /> Export CSV
            </button>
          </div>
        </div>

        {/* SUMMARY KPI CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sa-card p-4 sm:p-5">
            <span className="text-xs text-gray-500 font-medium block">
              Solved Issues
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-green-700 mt-1.5">
              {resolvedCount}
            </h2>
          </div>
          <div className="sa-card p-4 sm:p-5">
            <span className="text-xs text-gray-500 font-medium block">
              Total Assigned
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1.5">
              {totalCount}
            </h2>
          </div>
          <div className="sa-card p-4 sm:p-5">
            <span className="text-xs text-gray-500 font-medium block">
              Resolution Rate
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-blue-600 mt-1.5">
              {resolutionRate}
            </h2>
          </div>
          <div className="sa-card p-4 sm:p-5">
            <span className="text-xs text-gray-500 font-medium block">
              Photo-Verified Closures
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-green-700 mt-1.5">
              {verifiedProofCount}
            </h2>
          </div>
        </div>

        {/* SEARCH BAR */}
        <div className="sa-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search solved issues by Ticket ID, area, staff, or remarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="sa-input !pl-9 py-2 text-sm"
            />
          </div>
          <span className="text-xs font-semibold text-gray-600 shrink-0">
            Showing {filteredResolved.length} solved{" "}
            {filteredResolved.length === 1 ? "issue" : "issues"}
          </span>
        </div>

        {/* MOBILE CARDS */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="sa-card p-6 text-center text-sm text-gray-400">
              Loading solved issues...
            </div>
          ) : filteredResolved.length === 0 ? (
            <div className="sa-card p-8 text-center text-sm text-gray-500">
              No solved issues found for your department yet.
            </div>
          ) : (
            filteredResolved.map((it) => (
              <div key={`m-${it.tracking_id}`} className="sa-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200">
                    {it.tracking_id}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 text-[11px] font-bold px-2 py-0.5 uppercase">
                    <CheckCircle2 size={12} /> Solved
                  </span>
                </div>

                <div className="font-semibold text-sm text-gray-900">
                  {it.title}
                </div>
                <div className="text-xs text-gray-500 flex items-center gap-1">
                  <MapPin size={12} className="shrink-0" />
                  <span>
                    {it.area || "Municipal Ward"}{" "}
                    {it.landmark ? `(${it.landmark})` : ""}
                  </span>
                </div>
                {it.assigned_staff && (
                  <div className="text-xs text-gray-600 flex items-center gap-1">
                    <UserCheck size={12} className="shrink-0 text-green-700" />
                    <span>Resolved by: {it.assigned_staff}</span>
                  </div>
                )}
                {it.resolution_remarks && (
                  <p className="text-xs text-gray-700 bg-gray-50 p-2 border border-gray-200">
                    {it.resolution_remarks}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  <span className="text-[11px] text-gray-500 flex items-center gap-1">
                    <Clock size={11} /> {formatDate(it.updated_at || it.created_at)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openProofModal(it)}
                    className="sa-btn px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Eye size={14} /> View Proof
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden md:block sa-card p-0 overflow-x-auto">
          <table className="w-full sa-table text-left">
            <thead>
              <tr className="bg-gray-50 text-gray-600 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3 px-4">Ticket ID</th>
                <th className="py-3 px-4">Solved Issue &amp; Location</th>
                <th className="py-3 px-4">Resolved By</th>
                <th className="py-3 px-4">Resolution Summary</th>
                <th className="py-3 px-4">Resolved On</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-400">
                    Loading solved issues...
                  </td>
                </tr>
              ) : filteredResolved.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    No solved issues found for your department yet.
                  </td>
                </tr>
              ) : (
                filteredResolved.map((it) => (
                  <tr key={it.tracking_id} className="hover:bg-gray-50/80">
                    <td className="py-4 px-4 align-top">
                      <span className="font-mono font-bold text-green-700 block whitespace-nowrap">
                        {it.tracking_id}
                      </span>
                      <span className="inline-flex items-center gap-1 mt-1 bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 uppercase">
                        <CheckCircle2 size={11} /> Solved
                      </span>
                    </td>

                    <td className="py-4 px-4 align-top">
                      <div className="font-semibold text-gray-900">
                        {it.title}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        <MapPin size={12} className="shrink-0" />
                        <span>
                          {it.area || "Municipal Ward"}{" "}
                          {it.landmark ? `(${it.landmark})` : ""}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 align-top text-xs text-gray-700">
                      {it.assigned_staff || "Department Team"}
                    </td>

                    <td className="py-4 px-4 align-top text-xs text-gray-700 max-w-xs">
                      <p className="line-clamp-2">
                        {it.resolution_remarks || "Resolved and closed."}
                      </p>
                      {it.resolution_image_url && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 mt-1">
                          <ShieldCheck size={12} /> Proof Photo Attached
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 align-top text-xs text-gray-600 whitespace-nowrap">
                      {formatDate(it.updated_at || it.created_at)}
                    </td>

                    <td className="py-4 px-4 align-top text-right">
                      <button
                        type="button"
                        onClick={() => openProofModal(it)}
                        className="sa-btn px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Eye size={14} /> View Proof
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* RESOLVED ISSUE PROOF MODAL */}
        {selected && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-gray-300 p-4 sm:p-8 relative space-y-5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={20} />
              </button>

              <div className="flex flex-wrap items-center gap-2 pr-8">
                <span className="text-xs font-mono font-bold text-green-700 bg-green-50 px-2.5 py-1 border border-green-200">
                  {selected.tracking_id}
                </span>
                <span className="bg-green-100 text-green-800 text-xs px-2.5 py-1 font-bold uppercase">
                  Solved
                </span>
                <span className="text-xs font-semibold text-gray-600">
                  {selected.priority} Priority
                </span>
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                  {selected.title}
                </h2>
                {selected.description && (
                  <p className="text-xs text-gray-600 mt-1">
                    {selected.description}
                  </p>
                )}
              </div>

              {/* BEFORE vs AFTER PHOTOS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-gray-200 p-3 bg-gray-50">
                  <span className="text-xs font-bold text-gray-600 uppercase block mb-2">
                    Before (Citizen Evidence)
                  </span>
                  {getIssueImageUrls(selected).length > 0 ? (
                    <div className="space-y-2">
                      {getIssueImageUrls(selected).map((url, idx) => (
                        <img
                          key={url}
                          src={url}
                          alt={`Before ${idx + 1}`}
                          className="w-full h-40 object-cover border border-gray-200"
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 py-8 text-center">
                      No initial photo
                    </p>
                  )}
                </div>

                <div className="border border-green-300 p-3 bg-green-50/60">
                  <span className="text-xs font-bold text-green-800 uppercase block mb-2">
                    After (Resolution Proof)
                  </span>
                  {selected.resolution_image_url ? (
                    <img
                      src={resolveMediaUrl(selected.resolution_image_url)}
                      alt="Resolution Proof"
                      className="w-full h-40 object-cover border border-green-200"
                    />
                  ) : (
                    <p className="text-xs text-gray-500 py-8 text-center">
                      No resolution photo recorded
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 p-4 text-xs text-gray-700 space-y-1.5">
                <p>
                  <strong>Location:</strong> {selected.area}{" "}
                  {selected.landmark ? `(${selected.landmark})` : ""}
                </p>
                <p>
                  <strong>Resolved By:</strong>{" "}
                  {selected.assigned_staff || "Department Field Crew"}
                </p>
                <p>
                  <strong>Resolution Remarks:</strong>{" "}
                  {selected.resolution_remarks || "Work completed."}
                </p>
                {selected.resolution_ai_verification && (
                  <p className="text-green-800">
                    <strong>Verification Audit:</strong>{" "}
                    {selected.resolution_ai_verification}
                  </p>
                )}
                <p>
                  <strong>Resolved At:</strong>{" "}
                  {formatDate(selected.updated_at || selected.created_at)}
                </p>
              </div>

              {timeline.length > 0 && (
                <div>
                  <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider mb-3">
                    Resolution Timeline
                  </h4>
                  <div className="space-y-3 border-l-2 border-green-600 ml-2 pl-4">
                    {timeline.map((log) => (
                      <div key={log.id} className="relative">
                        <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 bg-green-600 rounded-full border-2 border-white"></div>
                        <span className="text-xs font-bold text-gray-900 block">
                          {log.action}
                        </span>
                        {log.notes && (
                          <p className="text-xs text-gray-600 mt-0.5">
                            {log.notes}
                          </p>
                        )}
                        <span className="text-[10px] text-gray-400 block mt-0.5">
                          {log.actor} • {formatDate(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="sa-btn px-5 py-2 text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DeptAdminLayout>
  );
}
