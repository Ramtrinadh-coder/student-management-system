import { useState } from "react";
import { api } from "../api.js";
import { FormField, Notice } from "../components/Ui.jsx";

export default function AuthPage({ hasAdmin, onAuthenticated }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registrationKey, setRegistrationKey] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = hasAdmin
        ? { email, password }
        : { full_name: fullName, email, password, registration_key: registrationKey };
      const result = await api(
        hasAdmin ? "/api/auth/login" : "/api/auth/register",
        { method: "POST", body: payload },
      );
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell d-flex align-items-center justify-content-center p-3">
      <section className="auth-card card border-0 shadow-sm p-4 p-md-5">
        <div className="d-flex align-items-center gap-3 mb-5">
          <div className="brand-mark" aria-hidden="true">S</div>
          <div>
            <div className="brand-name">CampusFlow</div>
            <div className="brand-caption">STUDENT MANAGEMENT</div>
          </div>
        </div>
        <div className="eyebrow mb-2">{hasAdmin ? "ADMIN PORTAL" : "INITIAL SETUP"}</div>
        <h1 className="h2 mb-2">{hasAdmin ? "Welcome back" : "Create the first admin"}</h1>
        <p className="text-secondary mb-4">
          {hasAdmin
            ? "Sign in to manage students, courses, and academic records."
            : "Use your private registration code to initialize this system."}
        </p>
        <Notice>{error}</Notice>
        <form onSubmit={submit} className="d-grid gap-3">
          {!hasAdmin && (
            <>
              <FormField label="Full name">
                <input
                  className="form-control"
                  autoComplete="name"
                  maxLength="120"
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </FormField>
              <FormField label="Registration code">
                <input
                  className="form-control"
                  autoComplete="off"
                  required
                  value={registrationKey}
                  onChange={(event) => setRegistrationKey(event.target.value)}
                />
              </FormField>
            </>
          )}
          <FormField label="Email">
            <input
              className="form-control"
              type="email"
              autoComplete="username"
              maxLength="254"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>
          <FormField label="Password" hint={!hasAdmin && "Use at least 12 characters."}>
            <input
              className="form-control"
              type="password"
              autoComplete={hasAdmin ? "current-password" : "new-password"}
              minLength={hasAdmin ? undefined : 12}
              maxLength="128"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>
          <button className="btn btn-primary btn-lg mt-2" disabled={submitting}>
            {submitting ? "Please wait..." : hasAdmin ? "Sign in" : "Create admin account"}
          </button>
        </form>
        <p className="text-secondary small mt-4 mb-0">
          Protected administrator access · Session-based authentication
        </p>
      </section>
    </main>
  );
}
