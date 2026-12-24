import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import DeptAdminLayout from "../components/DeptAdminLayout";
import HotspotClusterMap from "../../../components/HotspotClusterMap";
import ResolutionProofPanel from "../../../components/ResolutionProofPanel";
import WorkflowStageActions from "../../../components/WorkflowStageActions";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid
} from "recharts";
import {
  MapPin,
  ArrowRight,
  RefreshCw,
  Building2,
  UserCheck,
  Mail,
  Phone,
  Clock,
  Flame,
  Layers,
  Search,
  Eye,
  CheckCircle2,
  X
} from "lucide-react";
import {
  getIssues,
  getDepartments,
  updateIssueStatus,
  getIssueImageUrls,
  isStageAllowed,
  getStageSequenceWarning,
  API_BASE_URL
} from "../../../services/api";

export default function DeptDashboard() {
  const navigate = useNavigate();

  const [deptUser, setDeptUser] = useState(null);
  const [department, setDepartment] = useState(null);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Modal state
  const [selected, setSelected] = useState(null);
  const [assignedStaff, setAssignedStaff] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [resolutionRemarks, setResolutionRemarks] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [proofCoords, setProofCoords] = useState(null);
  const [proofVerified, setProofVerified] = useState(false);
  const [actionError, setActionError] = useState("");
  const [stageWarning, setStageWarning] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async (targetDeptId) => {
    if (!targetDeptId) return;
    setLoading(true);
    try {
      const [issuesRes, deptRes] = await Promise.all([
        getIssues({ department_id: targetDeptId }),
        getDepartments()
      ]);

      if (issuesRes.success && issuesRes.issues) {
        setIssues(issuesRes.issues);
      }

      if (deptRes?.success && Array.isArray(deptRes.departments)) {
        const matched = deptRes.departments.find(
          (d) => Number(d.id) === Number(targetDeptId)
        );
        if (matched) setDepartment(matched);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ok = localStorage.getItem("deptAuth") === "true";
    const rawUser = localStorage.getItem("deptUser");
    let parsedUser = null;
    try {
      parsedUser = rawUser ? JSON.parse(rawUser) : null;
    } catch {
      parsedUser = null;
    }

    if (!ok || !parsedUser?.department_id) {
      navigate("/dept/login");
      return;
    }

    setDeptUser(parsedUser);
    loadData(parsedUser.department_id);
  }, [navigate, loadData]);

  const clusterGroups = useMemo(() => {
    const map = new Map();
    for (const it of issues) {
      if (it.cluster_id && (it.cluster_count || 1) >= 2) {
        if (!map.has(it.cluster_id)) {
          map.set(it.cluster_id, {
            cluster_id: it.cluster_id,
            count: it.cluster_count,
            area: it.area || it.landmark || "Reported Location",
            lead_tracking_id: it.is_cluster_lead ? it.tracking_id : null,
            tickets: it.cluster_ticket_ids || [it.tracking_id]
          });
        } else if (it.is_cluster_lead) {
          map.get(it.cluster_id).lead_tracking_id = it.tracking_id;
        }
      }
    }
    return Array.from(map.values());
  }, [issues]);

  const total = issues.length;
  const pending = issues.filter((i) => i.status === "pending").length;
  const inProgress = issues.filter(
    (i) => i.status === "in-progress" || i.status === "accepted"
  ).length;
  const resolved = issues.filter((i) => i.status === "resolved").length;

  const stats = [
    { label: "Total Assigned", value: total, sub: "All reports" },
    { label: "Pending", value: pending, sub: "Needs review", color: "text-amber-600" },
    { label: "In-Progress", value: inProgress, sub: "Active work", color: "text-blue-600" },
    { label: "Resolved", value: resolved, sub: "Completed", color: "text-green-700" },
    {
      label: "Priority Hotspots",
      value: clusterGroups.length,
      sub: "Repeated spots",
      color: "text-red-700",
      highlight: clusterGroups.length > 0
    }
  ];

  const chartData = [
    { status: "Pending", count: pending, color: "#f59e0b" },
    { status: "In-Progress", count: inProgress, color: "#2563eb" },
    { status: "Resolved", count: resolved, color: "#16a34a" }
  ];

  const filteredIssues = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return issues.filter((it) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "clustered"
            ? Boolean(it.cluster_id && (it.cluster_count || 1) >= 2)
            : activeTab === "pending"
              ? it.status === "pending"
              : activeTab === "in-progress"
                ? it.status === "in-progress" || it.status === "accepted"
                : it.status === activeTab;

      const matchesSearch =
        !q ||
        (it.title && it.title.toLowerCase().includes(q)) ||
        (it.tracking_id && it.tracking_id.toLowerCase().includes(q)) ||
        (it.area && it.area.toLowerCase().includes(q)) ||
        (it.landmark && it.landmark.toLowerCase().includes(q));

      return matchesTab && matchesSearch;
    });
  }, [issues, activeTab, searchQuery]);

  const openIssueModal = (issue) => {
    setSelected(issue);
    setAssignedStaff(issue.assigned_staff || "Field Squad Alpha");
    setRejectReason(issue.rejected_reason || "");
    setResolutionRemarks(issue.resolution_remarks || "Issue cleared and verified on site.");
    setProofFile(null);
    setProofPreview(null);
    setProofCoords(null);
    setProofVerified(false);
    setActionError("");
    setStageWarning("");
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selected) return;

    if (!isStageAllowed(selected.status, newStatus)) {
      setActionError("");
      setStageWarning(getStageSequenceWarning(selected.status, newStatus));
      return;
    }
    setStageWarning("");

    if (newStatus === "rejected" && !rejectReason.trim()) {
      setActionError("Please enter a rejection reason before rejecting.");
      return;
    }

    if (newStatus === "resolved") {
      if (!proofFile) {
        setActionError("Resolution proof photo is required before marking this issue as Resolved.");
        return;
      }
      if (!proofCoords) {
        setActionError("Live GPS geotag is required for resolution proof. Click 'Capture Live GPS'.");
        return;
      }
      if (!proofVerified) {
        setActionError("Resolution proof must pass location and site verification before resolving.");
        return;
      }
    }

    setActionError("");
    setActionLoading(true);
    try {
      const res = await updateIssueStatus(selected.tracking_id || selected.id, {
        status: newStatus,
        assigned_staff: assignedStaff,
        rejected_reason: rejectReason,
        resolution_remarks: resolutionRemarks,
        ...(newStatus === "resolved" && proofFile
          ? {
              resolutionImage: proofFile,
              resolution_lat: proofCoords?.lat,
              resolution_lng: proofCoords?.lng
            }
          : {})
      });

      if (res.success) {
        setFeedbackMsg(`Ticket ${selected.tracking_id} updated to ${newStatus.toUpperCase()}.`);
        setSelected(null);
        await loadData(deptUser?.department_id);
        setTimeout(() => setFeedbackMsg(""), 5000);
      } else if (res.stageError) {
        setStageWarning(res.message || "Please follow the workflow sequence.");
      } else {
        setActionError(res.message || "Unable to update status.");
      }
    } catch {
      setActionError("Unable to update status right now. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "resolved":
        return (
          <span className="bg-green-100 text-green-800 text-[11px] px-2 py-0.5 font-bold uppercase whitespace-nowrap">
            Resolved
          </span>
        );
      case "in-progress":
        return (
          <span className="bg-blue-100 text-blue-800 text-[11px] px-2 py-0.5 font-bold uppercase whitespace-nowrap">
            In-Progress
          </span>
        );
      case "accepted":
        return (
          <span className="bg-indigo-100 text-indigo-800 text-[11px] px-2 py-0.5 font-bold uppercase whitespace-nowrap">
            Accepted
          </span>
        );
      case "rejected":
        return (
          <span className="bg-red-100 text-red-800 text-[11px] px-2 py-0.5 font-bold uppercase whitespace-nowrap">
            Rejected
          </span>
        );
      default:
        return (
          <span className="bg-amber-100 text-amber-800 text-[11px] px-2 py-0.5 font-bold uppercase whitespace-nowrap">
            Pending
          </span>
        );
    }
  };

  const departmentTitle =
    department?.name || deptUser?.department_name || "Department Operations";

  return (
    <DeptAdminLayout>
      <div className="space-y-6">
        {/* UNIFIED DEPARTMENT HEADER */}
        <section className="sa-card p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-3 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                <Building2 size={26} className="text-green-700 shrink-0" />
                <span className="truncate">{departmentTitle}</span>
              </h1>

              {department && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck size={14} className="text-green-700 shrink-0" />
                    <strong>Head:</strong> {department.head || "Department Officer"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-gray-400 shrink-0" />
                    <strong>Zone:</strong> {department.zone || "Municipal Zone"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={14} className="text-gray-400 shrink-0" />
                    {department.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone size={14} className="text-gray-400 shrink-0" />
                    {department.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} className="text-amber-600 shrink-0" />
                    <strong>Target Time:</strong> {department.sla_hours || 24} Hours
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => loadData(deptUser?.department_id)}
                disabled={loading}
                className="sa-btn secondary px-4 py-2.5 text-xs font-semibold"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                {loading ? "Loading..." : "Refresh"}
              </button>
              <Link
                to="/dept/issues"
                className="sa-btn px-4 py-2.5 text-xs font-semibold"
              >
                Issue Management <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        {feedbackMsg && (
          <div className="p-4 bg-green-50 border border-green-200 text-green-800 text-sm flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0" /> {feedbackMsg}
          </div>
        )}

        {/* STATS OVERVIEW */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className={`sa-card p-5 flex flex-col justify-between ${
                s.highlight ? "border-red-300 bg-red-50/40" : ""
              }`}
            >
              <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                {s.highlight && <Flame size={13} className="text-red-700 shrink-0" />}
                {s.label}
              </span>
              <h2 className={`text-3xl font-extrabold mt-2 ${s.color || "text-gray-900"}`}>
                {s.value}
              </h2>
              <span className="text-[11px] text-gray-400 mt-1 block">{s.sub}</span>
            </div>
          ))}
        </div>

        {/* HIGH-PRIORITY HOTSPOTS BANNER */}
        {clusterGroups.length > 0 && (
          <div className="bg-red-50 border border-red-300 p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
              <Layers size={18} className="shrink-0" />
              High-Priority Hotspots ({clusterGroups.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {clusterGroups.map((cl) => (
                <span
                  key={cl.cluster_id}
                  className="text-xs bg-white border border-red-300 text-red-800 px-3 py-1 font-medium"
                >
                  <strong className="font-mono">{cl.lead_tracking_id || cl.tickets[0]}</strong>{" "}
                  ({cl.count} reports • {cl.area})
                </span>
              ))}
            </div>
          </div>
        )}

        {/* MAP & CHART GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* MAP */}
          <div className="lg:col-span-2 sa-card p-6 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                <MapPin size={18} className="text-green-700 shrink-0" /> Department Issue Map
              </h3>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 inline-block bg-red-600"></span> Individual Reports
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-700 text-white">N</span> Multiple Reports
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-[340px]">
              <HotspotClusterMap issues={issues} heightClass="h-[340px]" />
            </div>
          </div>

          {/* STATUS WORKLOAD CHART */}
          <div className="sa-card p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-bold text-gray-900 text-lg mb-4">
                Resolution Workload
              </h3>

              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="status" stroke="#6b7280" fontSize={11} />
                    <YAxis stroke="#6b7280" fontSize={11} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count">
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100">
              <Link
                to="/dept/issues"
                className="w-full sa-btn justify-center text-xs font-semibold py-2.5"
              >
                Open Full Issue Queue
              </Link>
            </div>
          </div>
        </div>

        {/* MERGED DEPARTMENT COMPLAINTS QUEUE */}
        <section className="sa-card p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Department Complaints Queue</h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { key: "all", label: `All (${total})` },
                  {
                    key: "clustered",
                    label: `Priority Hotspots (${issues.filter((i) => (i.cluster_count || 1) >= 2).length})`
                  },
                  { key: "pending", label: `Pending (${pending})` },
                  { key: "in-progress", label: `Active (${inProgress})` },
                  { key: "resolved", label: `Resolved (${resolved})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3 py-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                      activeTab === tab.key
                        ? "bg-green-700 text-white"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Search ticket ID, area..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="sa-input pl-9 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* MOBILE CARDS */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="border border-gray-200 p-6 text-center text-gray-400 text-sm">
                Loading complaints...
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="border border-gray-200 p-6 text-center text-gray-400 text-sm">
                No complaints found in this view.
              </div>
            ) : (
              filteredIssues.map((it) => {
                const isClustered = (it.cluster_count || 1) >= 2;
                return (
                  <div
                    key={`m-${it.tracking_id || it.id}`}
                    className={`border border-gray-200 p-4 space-y-2.5 ${isClustered ? "bg-red-50/40 border-red-200" : "bg-white"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200">
                          {it.tracking_id}
                        </span>
                        {isClustered && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 px-1.5 py-0.5">
                            <Layers size={10} /> {it.cluster_count} Reports
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 shrink-0 ${
                          it.priority === "High"
                            ? "bg-red-100 text-red-700 border border-red-200"
                            : it.priority === "Low"
                              ? "bg-green-50 text-green-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {it.priority}
                      </span>
                    </div>

                    <div className="font-semibold text-sm text-gray-900">{it.title}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPin size={12} className="shrink-0" />
                      <span>{it.area || "Municipal Ward"} {it.landmark ? `(${it.landmark})` : ""}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                      {getStatusBadge(it.status)}
                      <button
                        type="button"
                        onClick={() => openIssueModal(it)}
                        className="sa-btn px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Eye size={14} /> Manage
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block border border-gray-200 overflow-x-auto">
            <table className="w-full sa-table text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-600 font-semibold text-xs uppercase tracking-wider">
                  <th className="py-3 px-4">Ticket ID</th>
                  <th className="py-3 px-4">Complaint &amp; Location</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-400 text-sm">
                      Loading complaints...
                    </td>
                  </tr>
                ) : filteredIssues.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-400 text-sm">
                      No complaints found in this view.
                    </td>
                  </tr>
                ) : (
                  filteredIssues.map((it) => {
                    const isClustered = (it.cluster_count || 1) >= 2;
                    return (
                      <tr
                        key={it.tracking_id || it.id}
                        className={`hover:bg-gray-50/80 transition ${isClustered ? "bg-red-50/30" : ""}`}
                      >
                        <td className="py-4 px-4 align-top">
                          <span className="font-mono font-bold text-green-700 block whitespace-nowrap">
                            {it.tracking_id}
                          </span>
                          {isClustered && (
                            <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 px-1.5 py-0.5 whitespace-nowrap">
                              <Layers size={10} /> {it.cluster_count} Reports
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 align-top">
                          <div className="font-semibold text-gray-900">{it.title}</div>
                          <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} className="shrink-0" />{" "}
                              {it.area || "Municipal Ward"} {it.landmark ? `(${it.landmark})` : ""}
                            </span>
                            {it.lat != null && it.lng != null && (
                              <a
                                href={`https://www.google.com/maps?q=${it.lat},${it.lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-green-700 font-semibold hover:underline"
                              >
                                Geotag ↗
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4 align-top">
                          <span
                            className={`text-xs font-bold px-2 py-0.5 inline-block whitespace-nowrap ${
                              it.priority === "High"
                                ? "bg-red-100 text-red-700 border border-red-200"
                                : it.priority === "Low"
                                  ? "bg-green-50 text-green-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {it.priority}
                          </span>
                        </td>

                        <td className="py-4 px-4 align-top">{getStatusBadge(it.status)}</td>

                        <td className="py-4 px-4 text-right align-top">
                          <button
                            type="button"
                            onClick={() => openIssueModal(it)}
                            className="sa-btn px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Eye size={14} /> Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ISSUE MANAGEMENT MODAL */}
        {selected && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-300 p-6 sm:p-8 relative">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-5 top-5 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={20} />
              </button>

              <div className="flex flex-wrap items-center gap-2 mb-2 pr-8">
                <span className="font-mono font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200 text-xs">
                  {selected.tracking_id}
                </span>
                {getStatusBadge(selected.status)}
                <span
                  className={`text-xs font-bold px-2 py-0.5 ${
                    selected.priority === "High"
                      ? "bg-red-100 text-red-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {selected.priority} Priority
                </span>
                {(selected.cluster_count || 1) >= 2 && (
                  <span className="text-xs font-bold bg-red-700 text-white px-2 py-0.5">
                    {selected.cluster_count} Reports at Same Location
                  </span>
                )}
              </div>

              <h2 className="text-xl font-bold text-gray-900 mb-2">{selected.title}</h2>
              <p className="text-xs text-gray-600 mb-4">{selected.description}</p>

              {(selected.cluster_ticket_ids?.length || 0) > 1 && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-xs text-red-800">
                  <strong>Related Reports at Same Location:</strong>{" "}
                  <span className="font-mono">{selected.cluster_ticket_ids.join(", ")}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                {getIssueImageUrls(selected).length > 0 ? (
                  <div className="border border-gray-200 p-2 bg-gray-50">
                    <span className="text-[11px] text-gray-500 font-semibold block mb-1">
                      Attached Photo Evidence ({getIssueImageUrls(selected).length})
                    </span>
                    <div
                      className={`grid gap-2 ${
                        getIssueImageUrls(selected).length > 1 ? "grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      {getIssueImageUrls(selected).map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`Evidence ${idx + 1}`}
                          className="w-full h-36 object-cover border border-gray-200"
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border border-gray-200 p-4 bg-gray-50 flex items-center justify-center text-xs text-gray-400">
                    No photo uploaded
                  </div>
                )}

                <div className="border border-gray-200 p-3 bg-gray-50 text-xs space-y-2">
                  <p>
                    <strong>Reporter:</strong> {selected.citizen_name} ({selected.citizen_phone})
                  </p>
                  <p>
                    <strong>Location:</strong> {selected.area}, {selected.landmark}
                  </p>
                  {selected.lat && selected.lng && (
                    <a
                      href={`https://www.google.com/maps?q=${selected.lat},${selected.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-green-700 font-semibold hover:underline inline-block"
                    >
                      Open Citizen GPS Pin ↗
                    </a>
                  )}
                  {selected.audio_url && (
                    <div className="pt-2">
                      <span className="text-[11px] text-gray-500 block mb-1">Voice Note:</span>
                      <audio
                        controls
                        src={
                          selected.audio_url.startsWith("http")
                            ? selected.audio_url
                            : `${API_BASE_URL}${selected.audio_url}`
                        }
                        className="w-full h-8"
                      />
                    </div>
                  )}
                </div>
              </div>

              {selected.resolution_image_url && (
                <div className="bg-green-50 border border-green-300 p-3 text-xs mb-5 space-y-2">
                  <div className="font-bold text-green-800">Verified Resolution Proof Photo</div>
                  <img
                    src={
                      selected.resolution_image_url.startsWith("http")
                        ? selected.resolution_image_url
                        : `${API_BASE_URL}${selected.resolution_image_url}`
                    }
                    alt="Verified Resolution Proof"
                    className="w-full max-h-48 object-cover border border-green-200"
                  />
                  {selected.resolution_ai_verification && (
                    <p className="text-[11px] text-gray-700">
                      {selected.resolution_ai_verification}
                    </p>
                  )}
                </div>
              )}

              <div className="border-t border-gray-200 pt-5 space-y-3">
                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                  Update Issue Status
                </h4>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Assign Field Crew / Engineer
                  </label>
                  <input
                    type="text"
                    value={assignedStaff}
                    onChange={(e) => setAssignedStaff(e.target.value)}
                    className="sa-input text-xs py-2"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Resolution Remarks
                    </label>
                    <input
                      type="text"
                      value={resolutionRemarks}
                      onChange={(e) => setResolutionRemarks(e.target.value)}
                      className="sa-input text-xs py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Rejection Reason (if rejecting)
                    </label>
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="sa-input text-xs py-2"
                      placeholder="Required if rejecting"
                    />
                  </div>
                </div>

                <ResolutionProofPanel
                  issue={selected}
                  proofFile={proofFile}
                  proofPreview={proofPreview}
                  proofCoords={proofCoords}
                  resolutionRemarks={resolutionRemarks}
                  onChangeFile={(file, preview) => {
                    setProofFile(file);
                    setProofPreview(preview);
                    setActionError("");
                    setStageWarning("");
                  }}
                  onChangeCoords={(c) => {
                    setProofCoords(c);
                    setActionError("");
                    setStageWarning("");
                  }}
                  onVerificationChange={setProofVerified}
                  errorMsg={actionError}
                />

                <WorkflowStageActions
                  currentStatus={selected.status}
                  actionLoading={actionLoading}
                  warningMessage={stageWarning}
                  onSelectStage={handleUpdateStatus}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </DeptAdminLayout>
  );
}
