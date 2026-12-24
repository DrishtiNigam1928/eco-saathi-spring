import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Building2, MapPin, Phone, Mail, Clock, UserCheck, Search,
  Flame, Layers, AlertTriangle, CheckCircle2, Eye, X, LogOut,
  Shield, LayoutDashboard, Sparkles, ArrowLeft
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ResolutionProofPanel from "../../components/ResolutionProofPanel";
import WorkflowStageActions from "../../components/WorkflowStageActions";
import {
  getDepartments,
  getIssues,
  updateIssueStatus,
  findDepartmentBySlug,
  getDepartmentPath,
  getIssueImageUrls,
  isStageAllowed,
  getStageSequenceWarning,
  API_BASE_URL
} from "../../services/api";

export default function DepartmentLanding() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [department, setDepartment] = useState(null);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'clustered' | 'pending' | 'in-progress' | 'resolved'
  const [searchQuery, setSearchQuery] = useState("");

  // Logged-in department admin / super admin session check
  const [deptUser, setDeptUser] = useState(null);
  const [superAdminUser, setSuperAdminUser] = useState(null);
  const [isDeptAdminHere, setIsDeptAdminHere] = useState(false);
  const [isSuperAdminHere, setIsSuperAdminHere] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  // Detail / Admin Action Modal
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
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const loadDepartmentPage = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setAccessDenied(false);
    try {
      const deptRes = await getDepartments();
      const allDepts = deptRes?.success ? (deptRes.departments || []) : [];
      const matched = findDepartmentBySlug(allDepts, slug);

      if (!matched) {
        setDepartment(null);
        setIssues([]);
        setNotFound(true);
        return;
      }

      setDepartment(matched);

      const superOk = localStorage.getItem("superAdminAuth") === "true";
      let parsedSuper = null;
      try {
        const rawSuper = localStorage.getItem("superAdminUser");
        parsedSuper = rawSuper ? JSON.parse(rawSuper) : null;
      } catch {
        parsedSuper = null;
      }

      const authOk = localStorage.getItem("deptAuth") === "true";
      let parsedAdmin = null;
      try {
        const raw = localStorage.getItem("deptUser");
        parsedAdmin = raw ? JSON.parse(raw) : null;
      } catch {
        parsedAdmin = null;
      }

      setSuperAdminUser(parsedSuper);
      setIsSuperAdminHere(superOk);
      setDeptUser(parsedAdmin);

      // Department admins use the unified Department Dashboard
      if (authOk && !superOk && parsedAdmin?.department_id) {
        navigate("/dept/dashboard", { replace: true });
        return;
      }

      setIsDeptAdminHere(Boolean(authOk && parsedAdmin && Number(parsedAdmin.department_id) === Number(matched.id)));

      const issuesRes = await getIssues({ department_id: matched.id });
      if (issuesRes?.success && Array.isArray(issuesRes.issues)) {
        setIssues(issuesRes.issues);
      } else {
        setIssues([]);
      }
    } catch (err) {
      console.error("Department landing load error:", err);
    } finally {
      setLoading(false);
    }
  }, [slug, navigate]);

  useEffect(() => {
    loadDepartmentPage();
  }, [loadDepartmentPage]);

  const handleDeptLogout = () => {
    localStorage.removeItem("deptAuth");
    localStorage.removeItem("deptUser");
    localStorage.removeItem("userRole");
    setDeptUser(null);
    setIsDeptAdminHere(false);
    navigate("/dept/login");
  };

  const openIssueModal = (item) => {
    setSelected(item);
    setAssignedStaff(item.assigned_staff || "Field Crew Alpha");
    setRejectReason(item.rejection_reason || "");
    setResolutionRemarks(item.resolution_remarks || "Inspection completed and hazard cleared.");
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofFile(null);
    setProofPreview(null);
    setProofCoords(null);
    setProofVerified(false);
    setActionError("");
    setStageWarning("");
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selected) return;
    setActionError("");
    setStageWarning("");

    if (!isStageAllowed(selected.status, newStatus)) {
      setStageWarning(getStageSequenceWarning(selected.status, newStatus));
      return;
    }

    if (newStatus === "rejected" && !rejectReason.trim()) {
      setStageWarning("Please provide a reason for rejecting the report.");
      return;
    }

    if (newStatus === "resolved") {
      if (!proofFile) {
        setActionError("Please capture or upload a geo-tagged resolution proof photo before clicking Resolve & Close.");
        return;
      }
      if (!proofCoords) {
        setActionError("Live GPS geotag coordinates are required. Click 'Capture Live GPS' near the complaint site.");
        return;
      }
      if (!proofVerified) {
        setActionError("Uploaded photo has not passed location & issue evidence verification. Upload a genuine on-site photo of the resolved complaint.");
        return;
      }
    }

    setActionLoading(true);
    try {
      const payload = {
        status: newStatus,
        assigned_staff: assignedStaff,
        rejection_reason: newStatus === "rejected" ? rejectReason : null,
        resolution_remarks: newStatus === "resolved" ? resolutionRemarks : null,
        actor: isSuperAdminHere
          ? `${superAdminUser?.name || "Super Administrator"} (Super Admin)`
          : deptUser
            ? `${deptUser.name} (${department?.name})`
            : "Department Staff"
      };

      if (newStatus === "resolved") {
        payload.resolutionImage = proofFile;
        payload.resolution_lat = String(proofCoords.lat);
        payload.resolution_lng = String(proofCoords.lng);
      }

      const res = await updateIssueStatus(selected.id, payload);

      if (res.success) {
        if (proofPreview) URL.revokeObjectURL(proofPreview);
        setProofFile(null);
        setProofPreview(null);
        setProofCoords(null);
        setFeedbackMsg(`Ticket ${selected.tracking_id} updated to ${newStatus.toUpperCase()}.`);
        if (newStatus === "resolved" || newStatus === "rejected") {
          setSelected(null);
        } else if (res.issue) {
          setSelected(res.issue);
        }
        await loadDepartmentPage();
        setTimeout(() => setFeedbackMsg(""), 4000);
      } else if (res.code === "INVALID_STAGE_SEQUENCE") {
        setStageWarning(res.message || "Please follow the workflow sequence.");
      } else {
        setActionError(res.message || "Unable to update status.");
      }
    } catch {
      setActionError("Network error updating ticket status.");
    } finally {
      setActionLoading(false);
    }
  };

  const clusterGroups = useMemo(() => {
    const map = new Map();
    for (const it of issues) {
      if (it.cluster_id && (it.cluster_count || 1) >= 2) {
        if (!map.has(it.cluster_id)) {
          map.set(it.cluster_id, {
            cluster_id: it.cluster_id,
            count: it.cluster_count,
            area: it.area || it.landmark || "Same Hotspot",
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

  const stats = useMemo(() => {
    const total = issues.length;
    const pending = issues.filter((i) => i.status === "pending").length;
    const active = issues.filter((i) => i.status === "in-progress" || i.status === "accepted").length;
    const resolved = issues.filter((i) => i.status === "resolved").length;
    return { total, pending, active, resolved, clusters: clusterGroups.length };
  }, [issues, clusterGroups]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return issues.filter((it) => {
      const matchesTab =
        activeTab === "all" ? true :
        activeTab === "clustered" ? Boolean(it.cluster_id && (it.cluster_count || 1) >= 2) :
        activeTab === "pending" ? it.status === "pending" :
        activeTab === "in-progress" ? (it.status === "in-progress" || it.status === "accepted") :
        it.status === activeTab;

      const matchesSearch =
        !q ||
        (it.title && it.title.toLowerCase().includes(q)) ||
        (it.tracking_id && it.tracking_id.toLowerCase().includes(q)) ||
        (it.cluster_id && it.cluster_id.toLowerCase().includes(q)) ||
        (it.area && it.area.toLowerCase().includes(q)) ||
        (it.landmark && it.landmark.toLowerCase().includes(q));

      return matchesTab && matchesSearch;
    });
  }, [issues, activeTab, searchQuery]);

  const getStatusBadge = (status) => {
    switch (status) {
      case "resolved":
        return <span className="bg-green-100 text-green-800 text-[11px] px-2 py-0.5 font-bold uppercase">Resolved</span>;
      case "in-progress":
        return <span className="bg-blue-100 text-blue-800 text-[11px] px-2 py-0.5 font-bold uppercase">In-Progress</span>;
      case "accepted":
        return <span className="bg-indigo-100 text-indigo-800 text-[11px] px-2 py-0.5 font-bold uppercase">Accepted</span>;
      case "rejected":
        return <span className="bg-red-100 text-red-800 text-[11px] px-2 py-0.5 font-bold uppercase">Rejected</span>;
      default:
        return <span className="bg-amber-100 text-amber-800 text-[11px] px-2 py-0.5 font-bold uppercase">Pending</span>;
    }
  };

  return (
    <>
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          {isSuperAdminHere ? (
            <Link to="/superadmin/departments" className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={14} /> All Municipal Departments (Super Admin)
            </Link>
          ) : isDeptAdminHere ? (
            <Link to="/dept/dashboard" className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={14} /> Department Dashboard
            </Link>
          ) : (
            <Link to="/departments" className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={14} /> All Municipal Departments
            </Link>
          )}
        </div>

        {loading ? (
          <div className="bg-white border border-gray-200 p-12 text-center text-gray-500 text-sm">
            Loading department portal & complaints...
          </div>
        ) : notFound || !department ? (
          <div className="bg-white border border-gray-200 p-12 text-center space-y-3">
            <AlertTriangle size={32} className="text-amber-600 mx-auto" />
            <h1 className="text-2xl font-bold text-gray-900">Department Not Found</h1>
            <p className="text-sm text-gray-600">No municipal department matched "{slug}".</p>
            <Link to="/departments" className="sa-btn px-5 py-2.5 text-xs font-bold inline-flex">
              Browse All Departments
            </Link>
          </div>
        ) : accessDenied ? (
          <div className="bg-white border-2 border-red-400 p-10 text-center space-y-3">
            <AlertTriangle size={36} className="text-red-600 mx-auto" />
            <h1 className="text-2xl font-bold text-gray-900">Access Restricted to Your Department</h1>
            <p className="text-sm text-gray-600 max-w-lg mx-auto">
              You are logged in as <strong>{deptUser?.department_name || "Department"} Admin</strong>. Department Admins can access only their own assigned department&apos;s complaints, while Super Admin can access all departments.
            </p>
            <Link
              to={getDepartmentPath({
                id: deptUser?.department_id,
                name: deptUser?.department_name,
                category_key: deptUser?.department_category
              })}
              className="sa-btn px-5 py-2.5 text-xs font-bold inline-flex"
            >
              Go to {deptUser?.department_name || "My Department"}
            </Link>
          </div>
        ) : (
          <>
            {/* DEPARTMENT HERO HEADER */}
            <section className="bg-white border border-gray-200 shadow-sm p-6 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold tracking-widest text-green-700 uppercase bg-green-50 px-2.5 py-1 border border-green-200">
                      Department Portal • {department.category_key}
                    </span>
                    {isSuperAdminHere && (
                      <span className="text-[11px] font-bold tracking-wider text-white uppercase bg-gray-900 px-2.5 py-1">
                        ✓ Super Admin Access
                      </span>
                    )}
                    {isDeptAdminHere && !isSuperAdminHere && (
                      <span className="text-[11px] font-bold tracking-wider text-white uppercase bg-green-700 px-2.5 py-1">
                        ✓ Logged In as {deptUser?.name}
                      </span>
                    )}
                  </div>

                  <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                    <Building2 size={28} className="text-green-700 shrink-0" />
                    {department.name}
                  </h1>

                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <UserCheck size={14} className="text-green-700" />
                      <strong>Head:</strong> {department.head || "Department Officer"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin size={14} className="text-gray-400" />
                      <strong>Zone:</strong> {department.zone || "Municipal Grid"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Mail size={14} className="text-gray-400" />
                      {department.email}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Phone size={14} className="text-gray-400" />
                      {department.phone}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock size={14} className="text-amber-600" />
                      <strong>SLA:</strong> {department.sla_hours} Hours
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 shrink-0">
                  {isSuperAdminHere ? (
                    <>
                      <Link to="/superadmin/departments" className="sa-btn px-4 py-2.5 text-xs font-bold">
                        <LayoutDashboard size={15} /> Super Admin Departments
                      </Link>
                      <Link to="/superadmin/dashboard" className="sa-btn secondary px-4 py-2.5 text-xs font-bold">
                        Command Dashboard
                      </Link>
                    </>
                  ) : isDeptAdminHere ? (
                    <>
                      <Link to="/dept/dashboard" className="sa-btn px-4 py-2.5 text-xs font-bold">
                        <LayoutDashboard size={15} /> Ops Map & Charts
                      </Link>
                      <button
                        type="button"
                        onClick={handleDeptLogout}
                        className="sa-btn secondary px-4 py-2.5 text-xs font-bold text-red-600"
                      >
                        <LogOut size={15} /> Sign Out
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/dept/login" className="sa-btn px-4 py-2.5 text-xs font-bold">
                        <Shield size={15} /> Dept Admin Login
                      </Link>
                      <Link to="/report" className="sa-btn secondary px-4 py-2.5 text-xs font-bold">
                        Report Issue to Dept
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* STATS BAR */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div className="bg-white border border-gray-200 p-4">
                <span className="text-xs text-gray-500 block">Department Complaints</span>
                <span className="text-2xl font-extrabold text-gray-900">{stats.total}</span>
              </div>
              <div className="bg-white border border-gray-200 p-4">
                <span className="text-xs text-gray-500 block">Pending Triage</span>
                <span className="text-2xl font-extrabold text-amber-600">{stats.pending}</span>
              </div>
              <div className="bg-white border border-gray-200 p-4">
                <span className="text-xs text-gray-500 block">Active / In-Progress</span>
                <span className="text-2xl font-extrabold text-blue-600">{stats.active}</span>
              </div>
              <div className="bg-white border border-gray-200 p-4">
                <span className="text-xs text-gray-500 block">Resolved</span>
                <span className="text-2xl font-extrabold text-green-700">{stats.resolved}</span>
              </div>
              <div className="bg-red-50 border border-red-200 p-4 col-span-2 sm:col-span-1">
                <span className="text-xs text-red-700 font-semibold flex items-center gap-1">
                  <Flame size={14} /> Priority Clusters
                </span>
                <span className="text-2xl font-extrabold text-red-700">{stats.clusters}</span>
              </div>
            </div>

            {/* CLUSTERED HOTSPOT PRIORITY BANNER */}
            {clusterGroups.length > 0 && (
              <div className="bg-red-50 border-2 border-red-300 p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                  <Layers size={18} />
                  High-Priority Hotspots ({clusterGroups.length})
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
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

            {feedbackMsg && (
              <div className="p-4 bg-green-50 border border-green-200 text-green-800 text-sm flex items-center gap-2">
                <CheckCircle2 size={18} /> {feedbackMsg}
              </div>
            )}

            {/* FILTER & SEARCH BAR */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1">
                {[
                  { key: "all", label: `All (${stats.total})` },
                  { key: "clustered", label: `Priority Hotspots (${issues.filter(i => (i.cluster_count || 1) >= 2).length})` },
                  { key: "pending", label: `Pending (${stats.pending})` },
                  { key: "in-progress", label: `Active (${stats.active})` },
                  { key: "resolved", label: `Resolved (${stats.resolved})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                      activeTab === tab.key
                        ? "bg-green-700 text-white"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                <input
                  type="text"
                  placeholder="Search ticket ID, area..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="sa-input pl-9 py-2 text-xs"
                />
              </div>
            </div>

            {/* MOBILE CARDS */}
            <div className="md:hidden space-y-3">
              {filteredIssues.length === 0 ? (
                <div className="bg-white border border-gray-200 p-6 text-center text-gray-400 text-sm">
                  No complaints found for {department.name} in this filter.
                </div>
              ) : (
                filteredIssues.map((it) => {
                  const isClustered = (it.cluster_count || 1) >= 2;
                  return (
                    <div
                      key={`m-${it.tracking_id}`}
                      className={`border border-gray-200 p-4 space-y-2.5 ${isClustered ? "bg-red-50/40" : "bg-white"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200">
                          {it.tracking_id}
                        </span>
                        <span className={`text-xs font-bold px-2 py-0.5 ${it.priority === 'High' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                          {it.priority}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-gray-900">{it.title}</div>
                      <div className="text-xs text-gray-500 flex items-center gap-1">
                        <MapPin size={12} className="shrink-0" /> {it.area || "Municipal Ward"}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        {getStatusBadge(it.status)}
                        <button
                          type="button"
                          onClick={() => openIssueModal(it)}
                          className="sa-btn px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Eye size={14} /> Details
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* DEPARTMENT-ONLY COMPLAINTS TABLE (DESKTOP) */}
            <div className="hidden md:block bg-white border border-gray-200 shadow-sm overflow-x-auto">
              <table className="w-full sa-table text-left">
                <thead>
                  <tr className="bg-gray-50 text-gray-600 font-semibold text-xs uppercase tracking-wider">
                    <th className="py-3 px-4">Ticket ID</th>
                    <th className="py-3 px-4">Complaint & Location</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {filteredIssues.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-gray-400 text-sm">
                        No complaints found for {department.name} in this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredIssues.map((it) => {
                      const isClustered = (it.cluster_count || 1) >= 2;
                      return (
                        <tr
                          key={it.tracking_id}
                          className={`hover:bg-gray-50/80 transition ${isClustered ? "bg-red-50/30" : ""}`}
                        >
                          <td className="py-4 px-4 align-top">
                            <span className="font-mono font-bold text-green-700 block">
                              {it.tracking_id}
                            </span>
                            {isClustered && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 px-1.5 py-0.5">
                                  <Layers size={10} /> {it.cluster_count} Reports
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top">
                            <div className="font-semibold text-gray-900">{it.title}</div>
                            <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={12} /> {it.area || "Ward"} {it.landmark ? `(${it.landmark})` : ""}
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
                              className={`text-xs font-bold px-2 py-0.5 inline-block ${
                                it.priority === "High"
                                  ? "bg-red-100 text-red-700 border border-red-200"
                                  : it.priority === "Low"
                                    ? "bg-green-50 text-green-700"
                                    : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {it.priority}
                            </span>
                            {it.priority_escalated && (
                              <span className="block text-[10px] text-red-700 font-semibold mt-1">
                                ↑ High Priority
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top">
                            {getStatusBadge(it.status)}
                          </td>

                          <td className="py-4 px-4 text-right align-top">
                            <button
                              type="button"
                              onClick={() => openIssueModal(it)}
                              className="sa-btn px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Eye size={14} /> {(isSuperAdminHere || isDeptAdminHere) ? "Manage" : "View"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* COMPLAINT DETAILS / DEPARTMENT ADMIN TRIAGE MODAL */}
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

              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-mono font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200 text-xs">
                  {selected.tracking_id}
                </span>
                {getStatusBadge(selected.status)}
                <span className={`text-xs font-bold px-2 py-0.5 ${selected.priority === "High" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-700"}`}>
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
                    <div className={`grid gap-2 ${getIssueImageUrls(selected).length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                      {getIssueImageUrls(selected).map((imgUrl, idx) => (
                        <img
                          key={imgUrl}
                          src={imgUrl}
                          alt={`Evidence ${idx + 1}`}
                          className={`w-full object-cover border border-gray-200 ${getIssueImageUrls(selected).length > 1 ? "h-24" : "h-36"}`}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border border-gray-200 p-4 bg-gray-50 text-center text-xs text-gray-400 flex items-center justify-center">
                    No photo uploaded
                  </div>
                )}

                <div className="border border-gray-200 p-4 bg-gray-50 text-xs space-y-1.5">
                  <span className="text-[11px] text-gray-500 font-semibold block mb-1">Location & Reporter</span>
                  <p><strong>Reporter:</strong> {selected.reporter_name}</p>
                  <p><strong>Area:</strong> {selected.area}</p>
                  <p><strong>Landmark:</strong> {selected.landmark}</p>
                  {selected.lat != null && selected.lng != null && (
                    <p>
                      <strong>Geotag:</strong> {Number(selected.lat).toFixed(5)}, {Number(selected.lng).toFixed(5)}{" "}
                      <a
                        href={`https://www.google.com/maps?q=${selected.lat},${selected.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-green-700 font-semibold hover:underline ml-1"
                      >
                        Open Map ↗
                      </a>
                    </p>
                  )}
                  {selected.audio_url && (
                    <div className="pt-2 border-t border-gray-200 mt-2">
                      <span className="font-semibold block mb-1">Voice Note:</span>
                      <audio
                        controls
                        src={selected.audio_url.startsWith("http") ? selected.audio_url : `${API_BASE_URL}${selected.audio_url}`}
                        className="w-full h-8"
                      />
                    </div>
                  )}
                </div>
              </div>

              {selected.ai_analysis && (
                <div className="bg-green-50 border border-green-200 p-3 text-xs text-green-900 mb-5">
                  <div className="flex items-center gap-1.5 font-bold mb-1">
                    <Sparkles size={14} className="text-green-700" /> AI Classification & Routing
                  </div>
                  <p className="text-[11px] text-gray-700">{selected.ai_analysis}</p>
                </div>
              )}

              {selected.resolution_image_url && (
                <div className="bg-green-50 border border-green-300 p-3 text-xs mb-5 space-y-2">
                  <div className="font-bold text-green-800">Verified Resolution Proof Photo</div>
                  <img
                    src={selected.resolution_image_url.startsWith("http") ? selected.resolution_image_url : `${API_BASE_URL}${selected.resolution_image_url}`}
                    alt="Verified Resolution Proof"
                    className="w-full max-h-48 object-cover border border-green-200"
                  />
                  {selected.resolution_ai_verification && (
                    <p className="text-[11px] text-gray-700">{selected.resolution_ai_verification}</p>
                  )}
                </div>
              )}

              {(isSuperAdminHere || isDeptAdminHere) ? (
                <div className="border-t border-gray-200 pt-5 space-y-3">
                  <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                    {isSuperAdminHere ? "Super Admin / Department Actions" : "Department Admin Actions"}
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
              ) : (
                <div className="border-t border-gray-200 pt-4 flex justify-between items-center text-xs text-gray-500">
                  <span>Sign in as {department.name} Admin to update ticket status.</span>
                  <Link to="/dept/login" className="text-green-700 font-semibold hover:underline">
                    Admin Login →
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
