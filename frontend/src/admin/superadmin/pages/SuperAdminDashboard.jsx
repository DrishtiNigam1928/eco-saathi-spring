import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer
} from "recharts";
import { 
  Building2, AlertTriangle, CheckCircle, Clock, 
  MapPin, ShieldAlert, Sparkles, RefreshCw 
} from "lucide-react";
import SuperAdminLayout from "../components/SuperAdminLayout";
import HotspotClusterMap from "../../../components/HotspotClusterMap";
import { getOverviewAnalytics, getIssues } from "../../../services/api";

const PIE_COLORS = ["#16a34a", "#2563eb", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#64748b"];

export default function SuperAdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState([
    { label: "Total Issues", value: 0 },
    { label: "Pending Issues", value: 0 },
    { label: "In-Progress", value: 0 },
    { label: "Resolved Issues", value: 0 },
    { label: "Resolution Rate", value: "0%" }
  ]);
  const [pieData, setPieData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [analyticsRes, issuesRes] = await Promise.all([
        getOverviewAnalytics(),
        getIssues()
      ]);

      if (analyticsRes.success) {
        setStats(analyticsRes.stats || []);
        setPieData(analyticsRes.pieData || []);
        setMonthlyData(analyticsRes.monthlyData || []);
      }

      if (issuesRes.success) {
        setIssues(issuesRes.issues || []);
      }
    } catch (err) {
      console.error("SuperAdmin Dashboard error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const ok = localStorage.getItem("superAdminAuth");
    if (!ok) {
      navigate("/superadmin/login");
    } else {
      loadData();
    }
  }, [navigate]);

  return (
    <SuperAdminLayout>
      <div className="space-y-6 sm:space-y-8">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
          <div>
            <span className="text-xs font-bold text-green-700 bg-green-50 px-2.5 py-1 border border-green-200 uppercase">
              Varanasi Smart City Authority
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-2">
              City-Wide Command Center & Analytics
            </h1>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="sa-btn px-4 py-2 text-sm font-semibold flex items-center gap-2 self-start sm:self-auto"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh Live Metrics
          </button>
        </div>

        {/* TOP STATS CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {stats.map((s, i) => (
            <div key={i} className="sa-card p-5">
              <span className="text-xs text-gray-500 font-medium block">{s.label}</span>
              <h2 className="text-3xl font-extrabold text-green-700 mt-2">{s.value}</h2>
            </div>
          ))}
        </div>

        {/* INTERACTIVE LIVE GIS MAP (Image 0 & Image 1 requirement) */}
        <div className="sa-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
            <div>
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <MapPin className="text-green-700" size={20} /> City-Wide Issue Map
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-red-500 inline-block"></span> Individual Reports
              </span>
              <span className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-700 text-white">N</span> Multiple Reports at Same Spot
              </span>
            </div>
          </div>

          <HotspotClusterMap issues={issues} heightClass="h-[280px] sm:h-[380px]" showDepartment />
        </div>

        {/* CHARTS ROW (RECHARTS) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* PIE CHART - ISSUES BY CATEGORY */}
          <div className="sa-card p-6">
            <h3 className="font-bold text-gray-900 text-base mb-1">
              Issues Classified by Category
            </h3>
            <p className="text-xs text-gray-500 mb-6">Distribution across municipal complaint categories.</p>

            <div className="h-[260px] flex items-center justify-center">
              {pieData.length === 0 ? (
                <p className="text-xs text-gray-400">Loading chart data...</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={85}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* BAR CHART - MONTHLY INTAKE */}
          <div className="sa-card p-6">
            <h3 className="font-bold text-gray-900 text-base mb-1">
              Monthly Issue Intake & Trend
            </h3>
            <p className="text-xs text-gray-500 mb-6">Volume of citizen submissions across recent reporting periods.</p>

            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="month" stroke="#6b7280" fontSize={12} />
                  <YAxis stroke="#6b7280" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="issues" fill="#16a34a" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
