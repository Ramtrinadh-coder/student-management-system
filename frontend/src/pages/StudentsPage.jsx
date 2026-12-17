import { useState } from "react";
import { api } from "../api.js";
import { DataTable, FormField, Loading, Notice, PageHeader } from "../components/Ui.jsx";
import { useApiData } from "../hooks/useApiData.js";

function emptyForm() {
  return {
    student_number: "",
    full_name: "",
    email: "",
    phone: "",
    gender: "",
    date_of_birth: "",
    address: "",
    enrollment_date: new Date().toISOString().slice(0, 10),
    status: "active",
  };
}

export default function StudentsPage() {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [courseId, setCourseId] = useState("");
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  if (courseId) query.set("course_id", courseId);
  query.set("page", String(page));
  query.set("page_size", "20");
  const { data, loading, error, reload } = useApiData(`/api/students?${query.toString()}`);
  const courses = useApiData("/api/courses");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [messageVariant, setMessageVariant] = useState("success");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setFormError("");
    setFormVisible(true);
  }

  function startEdit(student) {
    setEditingId(student.id);
    setForm({
      student_number: student.student_number,
      full_name: student.full_name,
      email: student.email,
      phone: student.phone || "",
      gender: student.gender || "",
      date_of_birth: student.date_of_birth || "",
      address: student.address || "",
      enrollment_date: student.enrollment_date,
      status: student.status,
    });
    setFormError("");
    setFormVisible(true);
  }

  async function saveStudent(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setMessage("");
    try {
      await api(
        editingId ? `/api/students/${editingId}` : "/api/students",
        { method: editingId ? "PUT" : "POST", body: form },
      );
      setFormVisible(false);
      setMessage(editingId ? "Student updated." : "Student added.");
      setMessageVariant("success");
      setPage(1);
      reload();
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeStudent(student) {
    if (!window.confirm(`Delete ${student.full_name}? Their enrollments and academic records will also be deleted.`)) return;
    setMessage("");
    try {
      await api(`/api/students/${student.id}`, { method: "DELETE" });
      setMessage("Student deleted.");
      setMessageVariant("success");
      reload();
    } catch (requestError) {
      setMessage(requestError.message);
      setMessageVariant("danger");
    }
  }

  const rows = data?.items || [];
  return (
    <>
      <PageHeader
        eyebrow="DIRECTORY"
        title="Students"
        description="Create and maintain student profiles."
        action={<button className="btn btn-primary" onClick={startCreate}>＋ Add student</button>}
      />
      <Notice variant={messageVariant} onClose={() => setMessage("")}>{message}</Notice>
      <Notice>{error || courses.error}</Notice>
      <section className="content-card card border-0 mb-4">
        <div className="card-body p-3">
          <form
            className="row g-2 align-items-center"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchText.trim());
              setPage(1);
            }}
          >
            <div className="col-12 col-md">
              <input
                className="form-control"
                aria-label="Search students"
                placeholder="Search by name, student ID, or email"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
              />
            </div>
            <div className="col-12 col-md-4">
              <select className="form-select" aria-label="Filter by course" value={courseId} onChange={(event) => { setCourseId(event.target.value); setPage(1); }}>
                <option value="">All courses</option>
                {(courses.data?.items || []).map((course) => (
                  <option value={course.id} key={course.id}>{course.course_code} · {course.course_name}</option>
                ))}
              </select>
            </div>
            <div className="col-auto">
              <button className="btn btn-outline-secondary" type="submit">Search</button>
            </div>
          </form>
        </div>
      </section>

      {formVisible && (
        <section className="content-card card border-0 mb-4">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h2 className="h5 mb-1">{editingId ? "Edit student" : "Add student"}</h2>
                <p className="small text-secondary mb-0">Course assignments are managed in Enrollments.</p>
              </div>
              <button className="btn-close" aria-label="Close form" onClick={() => setFormVisible(false)} />
            </div>
            <Notice>{formError}</Notice>
            <form className="row g-3" onSubmit={saveStudent}>
              <div className="col-12 col-md-4"><FormField label="Student ID"><input className="form-control" required maxLength="30" value={form.student_number} onChange={(e) => setForm({ ...form, student_number: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Full name"><input className="form-control" required maxLength="160" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Email"><input className="form-control" type="email" required maxLength="254" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Phone"><input className="form-control" type="tel" maxLength="32" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Gender"><select className="form-select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Date of birth"><input className="form-control" type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Enrollment date"><input className="form-control" type="date" required value={form.enrollment_date} onChange={(e) => setForm({ ...form, enrollment_date: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Status"><select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option></select></FormField></div>
              <div className="col-12"><FormField label="Address"><textarea className="form-control" rows="2" maxLength="500" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></FormField></div>
              <div className="col-12 d-flex gap-2"><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add student"}</button><button className="btn btn-light" type="button" onClick={() => setFormVisible(false)}>Cancel</button></div>
            </form>
          </div>
        </section>
      )}

      <section className="content-card card border-0">
        <div className="card-header bg-white border-0 px-4 pt-4">
          <h2 className="h5 mb-1">Student directory</h2>
          <p className="small text-secondary mb-0">{data?.total ?? 0} records</p>
        </div>
        {loading ? <Loading /> : (
          <div className="card-body p-0">
            <DataTable rows={rows} emptyMessage="No students match your search." columns={[
              { key: "student_number", label: "Student ID" },
              { key: "full_name", label: "Student" },
              { key: "email", label: "Email" },
              { key: "phone", label: "Phone" },
              { key: "courses", label: "Courses", render: (row) => row.courses || "Unassigned" },
              { key: "status", label: "Status", render: (row) => <span className={`badge text-bg-${row.status === "active" ? "success" : "secondary"}`}>{row.status}</span> },
              { key: "actions", label: "", render: (row) => <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(row)}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => removeStudent(row)}>Delete</button></div> },
            ]} />
            {data?.pages > 1 && (
              <div className="d-flex align-items-center justify-content-between border-top px-4 py-3">
                <span className="small text-secondary">Page {data.page} of {data.pages} · {data.total} students</span>
                <div className="d-flex gap-2">
                  <button className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
                  <button className="btn btn-sm btn-outline-secondary" disabled={page >= data.pages} onClick={() => setPage((value) => value + 1)}>Next</button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
