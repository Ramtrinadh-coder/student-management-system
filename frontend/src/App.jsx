import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { api, ApiError } from "./api.js";
import AuthenticatedLayout from "./components/AuthenticatedLayout.jsx";
import { Loading, Notice } from "./components/Ui.jsx";
import AcademicRecordsPage from "./pages/AcademicRecordsPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import CoursesPage from "./pages/CoursesPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import EnrollmentsPage from "./pages/EnrollmentsPage.jsx";
import ReportsPage from "./pages/ReportsPage.jsx";
import StudentsPage from "./pages/StudentsPage.jsx";

export default function App() {
  const [session, setSession] = useState({
    loading: true,
    error: "",
    user: null,
    hasAdmin: false,
  });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const status = await api("/api/auth/status");
        let user = null;
        try {
          const result = await api("/api/auth/me");
          user = result.user;
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error;
        }
        if (active) {
          setSession({ loading: false, error: "", user, hasAdmin: status.has_admins });
        }
      } catch (error) {
        if (active) {
          setSession({
            loading: false,
            error: error.message || "Unable to connect to the application.",
            user: null,
            hasAdmin: false,
          });
        }
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [retry]);

  if (session.loading) {
    return (
      <main className="auth-shell d-flex align-items-center justify-content-center p-3">
        <Loading label="Connecting to CampusFlow..." />
      </main>
    );
  }
  if (session.error) {
    return (
      <main className="auth-shell d-flex align-items-center justify-content-center p-3">
        <section className="auth-card card border-0 shadow-sm p-4">
          <h1 className="h4">Application connection required</h1>
          <Notice>{session.error}</Notice>
          <p className="text-secondary">
            Confirm Flask is running and that its MySQL settings are configured.
          </p>
          <button className="btn btn-primary" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (!session.user) {
    return (
      <AuthPage
        hasAdmin={session.hasAdmin}
        onAuthenticated={(user) =>
          setSession((current) => ({ ...current, user, hasAdmin: true }))
        }
      />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <AuthenticatedLayout
              user={session.user}
              onLogout={() => setSession((current) => ({ ...current, user: null }))}
            />
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="enrollments" element={<EnrollmentsPage />} />
          <Route path="academic-records" element={<AcademicRecordsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
