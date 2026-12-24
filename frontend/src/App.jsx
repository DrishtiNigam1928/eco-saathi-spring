import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Home from "./user/pages/Home";
import LoginCitizen from "./user/pages/LoginCitizen";
import SignupCitizen from "./user/pages/SignupCitizen";
import ReportIssue from "./user/pages/ReportIssue";
import TrackIssues from "./user/pages/TrackIssues";
import UserDashboard from "./user/pages/UserDashboard";
import Contact from "./user/pages/Contact";
import FAQ from "./user/pages/FAQ";
import About from "./user/pages/About";
import Services from "./user/pages/Services";
import DepartmentsDirectory from "./user/pages/DepartmentsDirectory";
import DepartmentLanding from "./user/pages/DepartmentLanding";
import SuperAdminLogin from "./admin/superadmin/pages/SuperAdminLogin";
import {
  RequireSuperAdmin,
  RequireDeptAdmin,
  RequireDepartmentPortal
} from "./components/RoleRouteGuard";
import SuperAdminDashboard from "./admin/superadmin/pages/SuperAdminDashboard";
import SuperAdminIssueManagement from "./admin/superadmin/pages/SuperAdminIssueManagement";
import SuperAdminDepartments from "./admin/superadmin/pages/SuperAdminDepartments";
import SuperAdminCreateAdmin from "./admin/superadmin/pages/SuperAdminCreateAdmin";
import DeptDashboard from "./admin/department/pages/DeptDashboard";
import DeptIssueManagement from "./admin/department/pages/DeptIssueManagement";
import DeptDepartments from "./admin/department/pages/DeptDepartments";
import DeptReports from "./admin/department/pages/DeptReports";
import DeptSettings from "./admin/department/pages/DeptSettings";
import DeptLogin from "./admin/department/pages/DeptLogin";
import MobileBottomNav from "./components/MobileBottomNav";

import "./styles/globals.css"; // Tailwind global CSS

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/contact" element={<Contact />} />

        {/* USER ROUTES */}
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<Services />} />
        <Route
          path="/departments"
          element={
            <RequireSuperAdmin>
              <DepartmentsDirectory />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="/department/:slug"
          element={
            <RequireDepartmentPortal>
              <DepartmentLanding />
            </RequireDepartmentPortal>
          }
        />
        <Route
          path="/departments/:slug"
          element={
            <RequireDepartmentPortal>
              <DepartmentLanding />
            </RequireDepartmentPortal>
          }
        />
        <Route path="/about" element={<About />} />
        <Route path="/login" element={<LoginCitizen />} />
        <Route path="/signup" element={<SignupCitizen />} />
        <Route path="/faq" element={<FAQ />} />

        {/* USE ONLY ONE TRACK ROUTE */}
        <Route path="/track" element={<TrackIssues />} />

        <Route path="/report" element={<ReportIssue />} />
        <Route path="/dashboard" element={<UserDashboard />} />

        {/* SUPER ADMIN ROUTES */}
        <Route path="/superadmin/login" element={<SuperAdminLogin />} />
        <Route
          path="/superadmin/dashboard"
          element={
            <RequireSuperAdmin>
              <SuperAdminDashboard />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="/superadmin/issues"
          element={
            <RequireSuperAdmin>
              <SuperAdminIssueManagement />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="/superadmin/departments"
          element={
            <RequireSuperAdmin>
              <SuperAdminDepartments />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="/superadmin/create-admin"
          element={
            <RequireSuperAdmin>
              <SuperAdminCreateAdmin />
            </RequireSuperAdmin>
          }
        />

        {/* DEPARTMENT ADMIN ROUTES */}
        <Route path="/dept/login" element={<DeptLogin />} />
        <Route
          path="/dept/dashboard"
          element={
            <RequireDeptAdmin>
              <DeptDashboard />
            </RequireDeptAdmin>
          }
        />
        <Route
          path="/dept/issues"
          element={
            <RequireDeptAdmin>
              <DeptIssueManagement />
            </RequireDeptAdmin>
          }
        />
        <Route
          path="/dept/departments"
          element={
            <RequireDeptAdmin>
              <DeptDepartments />
            </RequireDeptAdmin>
          }
        />
        <Route
          path="/dept/reports"
          element={
            <RequireDeptAdmin>
              <DeptReports />
            </RequireDeptAdmin>
          }
        />
        <Route
          path="/dept/settings"
          element={
            <RequireDeptAdmin>
              <DeptSettings />
            </RequireDeptAdmin>
          }
        />
      </Routes>
      <MobileBottomNav />
    </Router>
  );
}
