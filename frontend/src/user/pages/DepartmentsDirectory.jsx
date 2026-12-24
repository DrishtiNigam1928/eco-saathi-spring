import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Building2, MapPin, Phone, Mail, Clock, ArrowRight, UserCheck, Shield } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { getDepartments, getDepartmentPath } from "../../services/api";

export default function DepartmentsDirectory() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = localStorage.getItem("superAdminAuth") === "true";
  const isDeptAdmin = localStorage.getItem("deptAuth") === "true";
  let deptUser = null;
  try {
    const raw = localStorage.getItem("deptUser");
    deptUser = raw ? JSON.parse(raw) : null;
  } catch {
    deptUser = null;
  }
  const restrictedDeptId = !isSuperAdmin && isDeptAdmin && deptUser?.department_id
    ? Number(deptUser.department_id)
    : null;

  useEffect(() => {
    getDepartments()
      .then((res) => {
        if (res?.success && res.departments) {
          const all = res.departments;
          setDepartments(
            restrictedDeptId
              ? all.filter((d) => Number(d.id) === restrictedDeptId)
              : all
          );
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [restrictedDeptId]);

  return (
    <>
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-green-700 uppercase bg-green-50 px-2.5 py-1 border border-green-200">
              Municipal Authority Directory
            </span>
            <h1 className="text-3xl font-extrabold text-gray-900 mt-2">
              Municipal Departments & Landing Pages
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {restrictedDeptId
                ? `Signed in as ${deptUser?.department_name || "Department"} Admin — access is restricted to your assigned department.`
                : "Open any department portal to view its dedicated complaints queue, SLA commitments, and prioritized cluster hotspots."}
            </p>
          </div>

          <Link to="/dept/login" className="sa-btn px-4 py-2.5 text-xs font-bold self-start sm:self-auto">
            <Shield size={15} /> Department Admin Login
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-gray-200 p-12 text-center text-gray-500 text-sm">
            Loading municipal departments...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="bg-white border border-gray-200 shadow-sm hover:border-green-600 transition flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="w-10 h-10 bg-green-50 border border-green-200 text-green-700 flex items-center justify-center shrink-0">
                      <Building2 size={20} />
                    </div>
                    <span className="text-[11px] font-mono font-bold uppercase px-2 py-0.5 bg-gray-100 text-gray-700 border border-gray-200">
                      {dept.category_key}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-gray-900 leading-snug">{dept.name}</h2>

                  <div className="mt-3 space-y-1.5 text-xs text-gray-600">
                    <p className="flex items-center gap-1.5">
                      <UserCheck size={14} className="text-green-700 shrink-0" />
                      <span><strong>Head:</strong> {dept.head || "Department Officer"}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin size={14} className="text-gray-400 shrink-0" />
                      <span>{dept.zone || "Municipal Zone"}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Mail size={14} className="text-gray-400 shrink-0" />
                      <span>{dept.email}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone size={14} className="text-gray-400 shrink-0" />
                      <span>{dept.phone}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock size={14} className="text-amber-600 shrink-0" />
                      <span><strong>Base SLA:</strong> {dept.sla_hours} Hours</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs bg-gray-50 p-2 border border-gray-200">
                    <div>
                      <span className="block font-bold text-gray-900 text-sm">{dept.totalIssues ?? 0}</span>
                      <span className="text-[10px] text-gray-500 uppercase">Total</span>
                    </div>
                    <div>
                      <span className="block font-bold text-amber-700 text-sm">{dept.pendingIssues ?? 0}</span>
                      <span className="text-[10px] text-gray-500 uppercase">Pending</span>
                    </div>
                    <div>
                      <span className="block font-bold text-green-700 text-sm">{dept.resolvedIssues ?? 0}</span>
                      <span className="text-[10px] text-gray-500 uppercase">Resolved</span>
                    </div>
                  </div>

                  <Link
                    to={getDepartmentPath(dept)}
                    className="w-full sa-btn py-2.5 justify-center text-xs font-bold"
                  >
                    Open Department Page <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
