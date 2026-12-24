import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Search, Filter, MapPin, Clock, AlertCircle, 
  ChevronRight, X, Sparkles, Building2, Pencil, Trash2
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import CitizenEditComplaintModal from "../../components/CitizenEditComplaintModal";
import {
  getIssues,
  getIssueById,
  getIssueImageUrls,
  canCitizenManageIssue,
  deleteCitizenIssue,
  API_BASE_URL
} from "../../services/api";

export default function TrackIssues() {
  const navigate = useNavigate();

  useEffect(() => {
    const user = localStorage.getItem("citizenName");
    if (!user) {
      navigate("/login?redirect=/track");
    }
  }, [navigate]);

  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [scopeFilter, setScopeFilter] = useState("all"); // 'all' | 'mine'

  // Selected issue detail modal
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [, setLoadingDetail] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [actionMsg, setActionMsg] = useState("");

  const citizenPhone = (localStorage.getItem("citizenPhone") || "").trim();

  const fetchIssuesList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getIssues({
        status: statusFilter,
        category: categoryFilter,
        search: search.trim(),
        phone: scopeFilter === "mine" ? (citizenPhone || "__none__") : undefined
      });
      if (res.success && res.issues) {
        setIssues(res.issues);
      }
    } catch (err) {
      console.error("Error fetching issues:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, scopeFilter, search, citizenPhone]);

  useEffect(() => {
    fetchIssuesList();
  }, [fetchIssuesList]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchIssuesList();
  };

  const handleDeleteIssue = async (e, issue) => {
    e?.stopPropagation();
    const ok = window.confirm(`Delete your complaint ${issue.tracking_id}? This action cannot be undone.`);
    if (!ok) return;
    const phone = localStorage.getItem("citizenPhone") || "";
    try {
      const res = await deleteCitizenIssue(issue.id || issue.tracking_id, phone);
      if (res?.success) {
        if (selectedIssue?.tracking_id === issue.tracking_id) {
          setSelectedIssue(null);
        }
        setActionMsg(`Complaint ${issue.tracking_id} deleted.`);
        fetchIssuesList();
        setTimeout(() => setActionMsg(""), 4000);
      } else {
        alert(res?.message || "Unable to delete complaint.");
      }
    } catch {
      alert("Network error deleting complaint.");
    }
  };

  const openIssueDetails = async (issue) => {
    setSelectedIssue(issue);
    setLoadingDetail(true);
    try {
      const res = await getIssueById(issue.id);
      if (res.success) {
        setSelectedIssue(res.issue);
        setTimeline(res.timeline || []);
      }
    } catch (err) {
      console.error("Detail error:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status.toLowerCase()) {
      case "resolved":
        return <span className="bg-green-100 text-green-800 text-xs px-3 py-1 font-semibold uppercase">Resolved</span>;
      case "in-progress":
        return <span className="bg-blue-100 text-blue-800 text-xs px-3 py-1 font-semibold uppercase">In Progress</span>;
      case "accepted":
        return <span className="bg-indigo-100 text-indigo-800 text-xs px-3 py-1 font-semibold uppercase">Accepted</span>;
      case "rejected":
        return <span className="bg-red-100 text-red-800 text-xs px-3 py-1 font-semibold uppercase">Rejected</span>;
      default:
        return <span className="bg-amber-100 text-amber-800 text-xs px-3 py-1 font-semibold uppercase">Pending</span>;
    }
  };

  return (
    <>
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Track Civic Issues</h1>
          <p className="text-gray-600 mt-1">
            Real-time public tracker for all submitted civic complaints.
          </p>
        </div>

        {actionMsg && (
          <div className="mb-6 p-3 bg-green-50 border border-green-300 text-green-800 text-xs font-semibold">
            {actionMsg}
          </div>
        )}

        {/* SEARCH & FILTERS BAR */}
        <div className="bg-white border border-gray-200 p-4 mb-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={17} />
              <input
                type="text"
                placeholder="Search by Tracking ID (e.g. ECO-2401), area, or keyword..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="sa-input !pl-10 h-[42px] !py-0 text-sm w-full"
              />
            </div>
            <button type="submit" className="sa-btn h-[42px] px-5 text-sm font-semibold shrink-0">
              Search
            </button>
          </form>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            {/* SCOPE TOGGLE: ALL ISSUES vs MY ISSUES */}
            <div className="col-span-2 sm:col-span-1 inline-flex items-center border border-gray-300 bg-gray-50 p-0.5 h-[42px] shrink-0 justify-self-start">
              <button
                type="button"
                onClick={() => setScopeFilter("all")}
                className={`px-3 h-full text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                  scopeFilter === "all"
                    ? "bg-green-700 text-white"
                    : "text-gray-700 hover:bg-white"
                }`}
              >
                All Issues
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("mine")}
                className={`px-3 h-full text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                  scopeFilter === "mine"
                    ? "bg-green-700 text-white"
                    : "text-gray-700 hover:bg-white"
                }`}
              >
                My Issues
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-gray-600 shrink-0 pl-1">
              <Filter size={15} />
              <span>Filter:</span>
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="sa-input w-full sm:!w-auto sm:min-w-[135px] h-[42px] !py-0 px-3 text-xs font-medium shrink-0"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="in-progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="sa-input w-full sm:!w-auto sm:min-w-[140px] h-[42px] !py-0 px-3 text-xs font-medium shrink-0"
            >
              <option value="all">All Categories</option>
              <option value="garbage">Garbage</option>
              <option value="pothole">Pothole</option>
              <option value="streetlight">Streetlight</option>
              <option value="water_leak">Water Leak</option>
              <option value="sewage">Sewage</option>
              <option value="traffic_signal">Traffic Signal</option>
              <option value="tree">Fallen Tree</option>
            </select>
          </div>
        </div>

        {/* ISSUES LIST */}
        {loading ? (
          <div className="text-center py-16 bg-white border border-gray-200">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-green-600 border-t-transparent mb-3"></div>
            <p className="text-gray-500 font-medium">Fetching real-time civic issues...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="text-center py-16 bg-white border border-gray-200">
            <AlertCircle size={40} className="mx-auto text-gray-400 mb-2" />
            <h3 className="font-bold text-gray-800 text-lg">No reports found matching your criteria</h3>
            <p className="text-gray-500 text-sm mt-1">Try adjusting the filters or search term.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {issues.map((item) => (
              <div
                key={item.id}
                onClick={() => openIssueDetails(item)}
                className="bg-white border border-gray-200 p-5 shadow-sm hover:border-green-600 cursor-pointer transition flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 flex-1">
                  {/* Image Thumbnail */}
                  <div className="w-16 h-16 bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center overflow-hidden">
                    {item.image_url ? (
                      <img
                        src={item.image_url.startsWith('http') ? item.image_url : `${API_BASE_URL}${item.image_url}`}
                        alt="Issue"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl">📋</span>
                    )}
                  </div>

                  {/* Main Details */}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-green-700 bg-green-50 px-2 py-0.5 border border-green-200">
                        {item.tracking_id}
                      </span>
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 ${item.priority === 'High' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                        {item.priority} Urgency
                      </span>
                      {(item.cluster_count || 1) >= 2 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 bg-red-100 text-red-800 border border-red-300">
                          {item.cluster_count} Reports (High Priority)
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-gray-900 text-base">
                      {item.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mt-2">
                      <span className="flex items-center gap-1">
                        <MapPin size={14} className="text-gray-400" /> {item.area || item.location_address || "Location pending"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Building2 size={14} className="text-gray-400" /> {item.department_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={14} className="text-gray-400" /> {item.created_at}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Side Status & View Action */}
                <div className="flex flex-wrap items-center justify-between w-full md:w-auto md:justify-end gap-2.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100">
                  {getStatusBadge(item.status)}
                  {canCitizenManageIssue(item) && !["resolved", "rejected"].includes(String(item.status || "").toLowerCase()) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingIssue(item);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold border border-gray-300 bg-white hover:border-green-600 text-gray-700 hover:text-green-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                  )}
                  {canCitizenManageIssue(item) && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteIssue(e, item)}
                      className="px-2.5 py-1 text-xs font-semibold border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  )}
                  <span className="text-xs font-semibold text-green-700 flex items-center gap-1 ml-1">
                    Details <ChevronRight size={16} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ISSUE DETAIL MODAL / DRAWER */}
        {selectedIssue && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-gray-300 shadow-2xl p-4 sm:p-8 relative">
              <button
                onClick={() => setSelectedIssue(null)}
                className="absolute right-6 top-6 text-gray-400 hover:text-gray-700"
              >
                <X size={22} />
              </button>

              <div className="flex items-center gap-3 mb-2">
                <span className="text-sm font-mono font-bold text-green-700 bg-green-50 px-2.5 py-1 border border-green-200">
                  {selectedIssue.tracking_id}
                </span>
                {getStatusBadge(selectedIssue.status)}
                <span className={`text-xs font-bold px-2 py-0.5 ${selectedIssue.priority === 'High' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                  {selectedIssue.priority} Priority
                </span>
              </div>

              <h2 className="text-2xl font-bold text-gray-900 mt-2 mb-4">
                {selectedIssue.title}
              </h2>

              {/* Photo & Audio Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {getIssueImageUrls(selectedIssue).length > 0 && (
                  <div className="border border-gray-200 p-2 bg-gray-50">
                    <span className="text-xs text-gray-500 font-medium block mb-1">
                      Attached Photo Evidence ({getIssueImageUrls(selectedIssue).length})
                    </span>
                    <div className={`grid gap-2 ${getIssueImageUrls(selectedIssue).length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {getIssueImageUrls(selectedIssue).map((imgUrl, idx) => (
                        <img
                          key={imgUrl}
                          src={imgUrl}
                          alt={`Proof ${idx + 1}`}
                          className={`w-full object-cover border border-gray-200 ${getIssueImageUrls(selectedIssue).length > 1 ? 'h-28' : 'h-44'}`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="border border-gray-200 p-4 bg-gray-50 flex flex-col justify-between">
                  <div>
                    <span className="text-xs text-gray-500 font-medium block mb-2">Assigned Municipal Unit</span>
                    <p className="font-bold text-gray-900 text-sm flex items-center gap-2">
                      <Building2 size={16} className="text-green-700" /> {selectedIssue.department_name}
                    </p>

                    <div className="mt-3 text-xs text-gray-600 space-y-1">
                      <p><strong>Area:</strong> {selectedIssue.area}</p>
                      <p><strong>Landmark:</strong> {selectedIssue.landmark}</p>
                      <p>
                        <strong>Geotag:</strong> {Number(selectedIssue.lat).toFixed(5)}, {Number(selectedIssue.lng).toFixed(5)}{" "}
                        <a
                          href={`https://www.google.com/maps?q=${selectedIssue.lat},${selectedIssue.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-green-700 font-semibold hover:underline ml-1"
                        >
                          Open Map ↗
                        </a>
                      </p>
                    </div>
                  </div>

                  {selectedIssue.audio_url && (
                    <div className="mt-4 pt-3 border-t border-gray-200">
                      <span className="text-xs text-gray-600 font-medium block mb-1">Voice Recording Note</span>
                      <audio
                        controls
                        src={selectedIssue.audio_url.startsWith('http') ? selectedIssue.audio_url : `${API_BASE_URL}${selectedIssue.audio_url}`}
                        className="w-full h-9"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* AI Analysis Summary Box */}
              {selectedIssue.ai_analysis && (
                <div className="bg-green-50/70 border border-green-200 p-4 mb-6">
                  <div className="flex items-center gap-2 text-green-800 font-semibold text-xs mb-1 uppercase tracking-wider">
                    <Sparkles size={14} /> AI Processing & Intelligence Log
                  </div>
                  <p className="text-xs text-gray-700 leading-relaxed">
                    {selectedIssue.ai_analysis}
                  </p>
                </div>
              )}

              {selectedIssue.resolution_image_url && (
                <div className="bg-green-50 border border-green-300 p-4 mb-6 space-y-2">
                  <div className="text-xs font-bold text-green-800 uppercase tracking-wider">
                    Verified Geo-Tagged Resolution Proof
                  </div>
                  <img
                    src={selectedIssue.resolution_image_url.startsWith('http') ? selectedIssue.resolution_image_url : `${API_BASE_URL}${selectedIssue.resolution_image_url}`}
                    alt="Resolution Proof"
                    className="w-full max-h-48 object-cover border border-green-200"
                  />
                  {selectedIssue.resolution_ai_verification && (
                    <p className="text-xs text-gray-700">{selectedIssue.resolution_ai_verification}</p>
                  )}
                </div>
              )}

              {/* Audit Timeline */}
              <div>
                <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wider mb-4">
                  Resolution Progress History
                </h4>

                {timeline.length === 0 ? (
                  <p className="text-xs text-gray-500">Awaiting status transitions from department staff.</p>
                ) : (
                  <div className="space-y-4 border-l-2 border-green-600 ml-2 pl-4">
                    {timeline.map((log) => (
                      <div key={log.id} className="relative">
                        <div className="absolute -left-[21px] top-1 w-3 h-3 bg-green-600 rounded-full border-2 border-white"></div>
                        <span className="text-xs font-bold text-gray-900 block">{log.action}</span>
                        <p className="text-xs text-gray-600 mt-0.5">{log.notes}</p>
                        <span className="text-[10px] text-gray-400 block mt-1">
                          Actor: {log.actor} | {log.created_at}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-8 pt-4 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {canCitizenManageIssue(selectedIssue) && !["resolved", "rejected"].includes(String(selectedIssue.status || "").toLowerCase()) && (
                    <button
                      type="button"
                      onClick={() => setEditingIssue(selectedIssue)}
                      className="px-4 py-2 text-xs font-semibold border border-gray-300 bg-white hover:border-green-600 text-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil size={14} /> Edit My Complaint
                    </button>
                  )}
                  {canCitizenManageIssue(selectedIssue) && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteIssue(e, selectedIssue)}
                      className="px-4 py-2 text-xs font-semibold border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={14} /> Delete My Complaint
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setSelectedIssue(null)}
                  className="sa-btn px-6 py-2"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {editingIssue && (
        <CitizenEditComplaintModal
          issue={editingIssue}
          onClose={() => setEditingIssue(null)}
          onSaved={(updated) => {
            setEditingIssue(null);
            if (selectedIssue?.tracking_id === updated.tracking_id) {
              setSelectedIssue(updated);
            }
            setActionMsg(`Complaint ${updated.tracking_id} updated.`);
            fetchIssuesList();
            setTimeout(() => setActionMsg(""), 4000);
          }}
        />
      )}

      <Footer />
    </>
  );
}
