import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Phone, Mail, Building2, Clock, UserCheck, ArrowRight } from "lucide-react";
import DeptAdminLayout from "../components/DeptAdminLayout";
import { getDepartments } from "../../../services/api";

export default function DeptDepartments() {
  const navigate = useNavigate();
  const [department, setDepartment] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ok = localStorage.getItem("deptAuth") === "true";
    let parsedUser = null;
    try {
      const raw = localStorage.getItem("deptUser");
      parsedUser = raw ? JSON.parse(raw) : null;
    } catch {
      parsedUser = null;
    }

    if (!ok || !parsedUser?.department_id) {
      navigate("/dept/login");
      return;
    }

    getDepartments()
      .then((res) => {
        if (res?.success && Array.isArray(res.departments)) {
          const ownDept = res.departments.find(
            (d) => Number(d.id) === Number(parsedUser.department_id)
          );
          setDepartment(ownDept || null);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [navigate]);

  return (
    <DeptAdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Assigned Department</h1>
          </div>

          {department && (
            <Link
              to="/dept/dashboard"
              className="sa-btn px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              Open Dashboard <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {loading ? (
          <p className="text-gray-400 py-8 text-sm">Loading your department details...</p>
        ) : !department ? (
          <div className="sa-card p-6 border border-gray-200 text-sm text-gray-500">
            Assigned department record not found.
          </div>
        ) : (
          <div className="sa-card p-6 border border-gray-200 max-w-xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-green-700 bg-green-50 px-2.5 py-1 border border-green-200">
                SLA: {department.sla_hours || 24}h
              </span>
              <span className="text-[11px] font-bold bg-green-100 text-green-800 px-2.5 py-1">
                ACTIVE DUTY
              </span>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 text-xl flex items-center gap-2">
                <Building2 size={20} className="text-green-700" />
                {department.name}
              </h2>
              <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                <MapPin size={12} /> {department.zone || "Municipal Zone"}
              </p>
            </div>

            <div className="text-xs text-gray-700 space-y-2 border-t border-gray-100 pt-3">
              <p className="flex items-center gap-2">
                <UserCheck size={14} className="text-green-700" />
                <strong>Head:</strong> {department.head || "Appointed Officer"}
              </p>
              <p className="flex items-center gap-2">
                <Phone size={14} className="text-gray-400" />
                <strong>Helpline:</strong> {department.phone}
              </p>
              <p className="flex items-center gap-2">
                <Mail size={14} className="text-gray-400" />
                <strong>Email:</strong> {department.email}
              </p>
              <p className="flex items-center gap-2">
                <Clock size={14} className="text-amber-600" />
                <strong>Workload:</strong> {department.pendingIssues || 0} Pending / {department.resolvedIssues || 0} Resolved
              </p>
            </div>

            <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-3">
              <Link to="/dept/issues" className="sa-btn px-4 py-2 text-xs font-semibold">
                Manage Department Queue
              </Link>
              <Link to="/dept/dashboard" className="sa-btn secondary px-4 py-2 text-xs font-semibold">
                Department Dashboard
              </Link>
            </div>
          </div>
        )}
      </div>
    </DeptAdminLayout>
  );
}
