import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Notice } from "./Ui.jsx";

const navigation = [
  { to: "/", label: "Overview", icon: "▦", end: true },
  { to: "/students", label: "Students", icon: "◉" },
  { to: "/courses", label: "Courses", icon: "▤" },
  { to: "/enrollments", label: "Enrollments", icon: "↗" },
  { to: "/academic-records", label: "Academic records", icon: "▥" },
  { to: "/reports", label: "Reports", icon: "▧" },
];

export default function AuthenticatedLayout({ user, onLogout }) {
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await api("/api/auth/logout", { method: "POST" });
      onLogout();
      navigate("/");
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">S</div>
          <div>
            <div className="brand-name">CampusFlow</div>
            <div className="brand-caption">ADMIN CONSOLE</div>
          </div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">{user.full_name.slice(0, 1).toUpperCase()}</div>
          <div className="user-summary">
            <div className="user-name">{user.full_name}</div>
            <div className="user-role">Administrator</div>
          </div>
          <button
            className="btn btn-link logout-button"
            type="button"
            aria-label="Log out"
            disabled={loggingOut}
            onClick={handleLogout}
          >
            ⇥
          </button>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <span className="topbar-label">Student administration</span>
          <span className="topbar-user">{user.email}</span>
        </header>
        <div className="page-content">
          <Notice>{logoutError}</Notice>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
