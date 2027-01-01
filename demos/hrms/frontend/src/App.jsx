import { lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { ConfirmProvider } from "@/context/ConfirmContext";
import { Toaster } from "sonner";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import LemburReminder from "@/components/LemburReminder";
import PageSkeleton from "@/components/PageSkeleton";

// Route-level code splitting agar bundle awal (/login & shell utama) jauh lebih ringan
const AuthCallback = lazy(() => import("@/pages/AuthCallback"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const EmployeeList = lazy(() => import("@/pages/EmployeeList"));
const EmployeeDetail = lazy(() => import("@/pages/EmployeeDetail"));
const EmployeeForm = lazy(() => import("@/pages/EmployeeForm"));
const UsersPage = lazy(() => import("@/pages/UsersPage"));
const GajiList = lazy(() => import("@/pages/GajiList"));
const GajiForm = lazy(() => import("@/pages/GajiForm"));
const GajiDetail = lazy(() => import("@/pages/GajiDetail"));
const RekapPage = lazy(() => import("@/pages/RekapPage"));
const MasterPage = lazy(() => import("@/pages/MasterPage"));
const AnnouncementsPage = lazy(() => import("@/pages/AnnouncementsPage"));
const CutiPage = lazy(() => import("@/pages/CutiPage"));
const LayananPage = lazy(() => import("@/pages/LayananPage"));
const AnalyticsPage = lazy(() => import("@/pages/AnalyticsPage"));
const PenilaianPage = lazy(() => import("@/pages/PenilaianPage"));
const PresensiPage = lazy(() => import("@/pages/PresensiPage"));
const RekapPresensiPage = lazy(() => import("@/pages/RekapPresensiPage"));
const SecurityPage = lazy(() => import("@/pages/SecurityPage"));
const CalendarPage = lazy(() => import("@/pages/CalendarPage"));
const ActivityLogsPage = lazy(() => import("@/pages/ActivityLogsPage"));
const UpaPage = lazy(() => import("@/pages/UpaPage"));
const SmartDinasPage = lazy(() => import("@/pages/SmartDinasPage"));
const AbkListPage = lazy(() => import("@/pages/AbkListPage"));
const AbkFormPage = lazy(() => import("@/pages/AbkFormPage"));

function PageFallback() {
  return <PageSkeleton />;
}

function ProtectedRoute({ children, roles, allowAnalytics, allowEmployeeView, allowEmployeeEdit, allowUpaAccess, allowAbkAccess }) {
  const { user, loading } = useAuth();
  if (loading) return <PageSkeleton fullScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowAnalytics && user.can_view_analytics) return children;
  if (allowAbkAccess && user.can_access_abk) return children;
  if (allowEmployeeView && user.employee_scope && user.employee_scope !== "self") return children;
  if (allowEmployeeEdit && user.can_edit_employees) return children;
  if (allowUpaAccess && (user.role === "kabid_sdm" || user.is_pengelola_upa || user.is_upa_pembina || user.is_upa_anggota)) return children;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) {
    return (
      <Suspense fallback={<PageFallback />}>
        <AuthCallback />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/pegawai" element={<ProtectedRoute roles={["admin", "viewer", "keuangan", "kabid_sdm", "kabid_keuangan"]} allowEmployeeView><EmployeeList /></ProtectedRoute>} />
          <Route path="/pegawai/baru" element={<ProtectedRoute roles={["admin", "kabid_sdm"]} allowEmployeeEdit><EmployeeForm /></ProtectedRoute>} />
          <Route path="/pegawai/:id" element={<ProtectedRoute roles={["admin", "viewer", "keuangan", "kabid_sdm", "kabid_keuangan", "pegawai"]} allowEmployeeView><EmployeeDetail /></ProtectedRoute>} />
          <Route path="/pegawai/:id/edit" element={<ProtectedRoute roles={["admin", "kabid_sdm"]} allowEmployeeEdit><EmployeeForm /></ProtectedRoute>} />
          <Route path="/gaji" element={<GajiList />} />
          <Route path="/gaji/baru" element={<ProtectedRoute roles={["keuangan", "kabid_sdm"]}><GajiForm /></ProtectedRoute>} />
          <Route path="/gaji/:id" element={<GajiDetail />} />
          <Route path="/gaji/:id/edit" element={<ProtectedRoute roles={["keuangan", "kabid_sdm"]}><GajiForm /></ProtectedRoute>} />
          <Route path="/rekap" element={<ProtectedRoute roles={["keuangan", "kabid_sdm", "kabid_keuangan", "viewer"]}><RekapPage /></ProtectedRoute>} />
          <Route path="/pengumuman" element={<AnnouncementsPage />} />
          <Route path="/cuti" element={<ProtectedRoute roles={["admin", "kabid_sdm", "pegawai", "keuangan", "kabid_keuangan", "viewer"]}><CutiPage /></ProtectedRoute>} />
          <Route path="/dinasku" element={<ProtectedRoute roles={["admin", "kabid_sdm", "pegawai", "keuangan", "kabid_keuangan", "viewer", "kepala_unit"]}><SmartDinasPage /></ProtectedRoute>} />
          <Route path="/smart-dinas" element={<Navigate to="/dinasku" replace />} />
          <Route path="/layanan" element={<LayananPage />} />
          <Route path="/penilaian" element={<ProtectedRoute roles={["kabid_sdm", "pegawai", "keuangan", "kabid_keuangan", "admin", "viewer"]}><PenilaianPage /></ProtectedRoute>} />
          <Route path="/upa" element={<ProtectedRoute roles={["viewer"]} allowUpaAccess><UpaPage /></ProtectedRoute>} />
          <Route path="/presensi" element={<ProtectedRoute roles={["admin", "kabid_sdm", "viewer", "kepala_unit", "kabid_pendidikan", "pegawai", "keuangan", "kabid_keuangan"]}><PresensiPage /></ProtectedRoute>} />
          <Route path="/rekap-presensi" element={<ProtectedRoute roles={["admin", "kabid_sdm", "viewer", "kepala_unit", "kabid_pendidikan", "pegawai", "keuangan", "kabid_keuangan"]}><RekapPresensiPage /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute roles={["kabid_sdm", "kabid_keuangan", "viewer"]} allowAnalytics><AnalyticsPage /></ProtectedRoute>} />
          <Route path="/abk" element={<ProtectedRoute roles={["kabid_sdm", "kepala_unit", "kabid_pendidikan"]} allowAbkAccess><AbkListPage /></ProtectedRoute>} />
          <Route path="/abk/baru" element={<ProtectedRoute roles={["kabid_sdm", "kepala_unit", "kabid_pendidikan"]} allowAbkAccess><AbkFormPage /></ProtectedRoute>} />
          <Route path="/abk/:id" element={<ProtectedRoute roles={["kabid_sdm", "kepala_unit", "kabid_pendidikan"]} allowAbkAccess><AbkFormPage /></ProtectedRoute>} />
          <Route path="/abk/:id/edit" element={<ProtectedRoute roles={["kabid_sdm", "kepala_unit", "kabid_pendidikan"]} allowAbkAccess><AbkFormPage /></ProtectedRoute>} />
          <Route path="/master" element={<ProtectedRoute roles={["kabid_sdm", "viewer"]}><MasterPage /></ProtectedRoute>} />
          <Route path="/pengguna" element={<ProtectedRoute roles={["kabid_sdm", "viewer"]}><UsersPage /></ProtectedRoute>} />
          <Route path="/aktivitas" element={<ProtectedRoute roles={["kabid_sdm", "viewer"]}><ActivityLogsPage /></ProtectedRoute>} />
          <Route path="/keamanan" element={<SecurityPage />} />
          <Route path="/kalender" element={<CalendarPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="App">
        <BrowserRouter>
          <AuthProvider>
            <SettingsProvider>
              <ConfirmProvider>
                <AppRouter />
                <LemburReminder />
                <Toaster position="top-right" richColors />
              </ConfirmProvider>
            </SettingsProvider>
          </AuthProvider>
        </BrowserRouter>
      </div>
    </MotionConfig>
  );
}
