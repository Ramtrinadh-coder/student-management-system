import { useState } from "react";
import { api } from "../api.js";
import { DataTable, FormField, Loading, Notice, PageHeader } from "../components/Ui.jsx";
import { useApiData } from "../hooks/useApiData.js";

function emptyForm() {
  return {
    student_id: "",
    course_id: "",
    enrollment_date: new Date().toISOString().slice(0, 10),
    status: "active",
    notes: "",
  };
}

export default function EnrollmentsPage() {
  const [query, setQuery] = useState("");
  const [searchText, setSearchText] = useState("");
  const { data, loading, error, reload } = useApiData(
    `/api/enrollments?page_size=100${query ? `&search=${encodeURIComponent(query)}` : ""}`,
  );
  const students = useApiData("/api/students?page_size=100");
  const courses = useApiData("/api/courses");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [messageVariant, setMessageVariant] = useState("success");
  const [saving, setSaving] = useState(false);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setFormError("");
    setFormVisible(true);
  }

  function startEdit(enrollment) {
    setEditingId(enrollment.id);
    setForm({
      student_id: String(enrollment.student_id),
      course_id: String(enrollment.course_id),
      enrollment_date: enrollment.enrollment_date,
      status: enrollment.status,
      notes: enrollment.notes || "",
    });
    setFormError("");
    setFormVisible(true);
  }

  async function saveEnrollment(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setMessage("");
    try {
      await api(
        editingId ? `/api/enrollments/${editingId}` : "/api/enrollments",
        { method: editingId ? "PUT" : "POST", body: form },
      );
      setFormVisible(false);
      setMessage(editingId ? "Enrollment updated." : "Student enrolled.");
      setMessageVariant("success");
      reload();
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeEnrollment(enrollment) {
    if (!window.confirm(`Remove ${enrollment.student_name} from ${enrollment.course_name}? Associated academic records will also be removed.`)) return;
    try {
      await api(`/api/enrollments/${enrollment.id}`, { method: "DELETE" });
      setMessage("Enrollment removed.");
      setMessageVariant("success");
      reload();
    } catch (requestError) {
      setMessage(requestError.message);
      setMessageVariant("danger");
    }
  }

  const availableStudents = (students.data?.items || []).filter((item) => item.status === "active");
  const availableCourses = (courses.data?.items || []).filter((item) => item.is_active);

  return (
    <>
      <PageHeader
        eyebrow="REGISTRATION"
        title="Enrollments"
        description="Assign students to courses and track enrollment status."
        action={<button className="btn btn-primary" onClick={startCreate}>＋ New enrollment</button>}
      />
      <Notice variant={messageVariant} onClose={() => setMessage("")}>{message}</Notice>
      <Notice>{error || students.error || courses.error}</Notice>
      <section className="content-card card border-0 mb-4">
        <div className="card-body p-3">
          <form className="d-flex gap-2" onSubmit={(event) => { event.preventDefault(); setQuery(searchText.trim()); }}>
            <input className="form-control" aria-label="Search enrollments" placeholder="Search student or course" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            <button className="btn btn-outline-secondary" type="submit">Search</button>
          </form>
        </div>
      </section>

      {formVisible && (
        <section className="content-card card border-0 mb-4">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between mb-3">
              <h2 className="h5">{editingId ? "Edit enrollment" : "New enrollment"}</h2>
              <button className="btn-close" aria-label="Close form" onClick={() => setFormVisible(false)} />
            </div>
            <Notice>{formError}</Notice>
            <form className="row g-3" onSubmit={saveEnrollment}>
              <div className="col-12 col-md-6">
                <FormField label="Student">
                  <select className="form-select" required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}>
                    <option value="">Select a student</option>
                    {(editingId ? students.data?.items || [] : availableStudents).map((student) => <option value={student.id} key={student.id}>{student.student_number} · {student.full_name}</option>)}
                  </select>
                </FormField>
              </div>
              <div className="col-12 col-md-6">
                <FormField label="Course">
                  <select className="form-select" required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
                    <option value="">Select a course</option>
                    {(editingId ? courses.data?.items || [] : availableCourses).map((course) => <option value={course.id} key={course.id}>{course.course_code} · {course.course_name}</option>)}
                  </select>
                </FormField>
              </div>
              <div className="col-12 col-md-4"><FormField label="Enrollment date"><input className="form-control" type="date" required value={form.enrollment_date} onChange={(e) => setForm({ ...form, enrollment_date: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Status"><select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="completed">Completed</option><option value="withdrawn">Withdrawn</option></select></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Notes"><input className="form-control" maxLength="500" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></FormField></div>
              <div className="col-12 d-flex gap-2"><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Enroll student"}</button><button className="btn btn-light" type="button" onClick={() => setFormVisible(false)}>Cancel</button></div>
            </form>
          </div>
        </section>
      )}

      <section className="content-card card border-0">
        <div className="card-header bg-white border-0 px-4 pt-4"><h2 className="h5 mb-1">Enrollment register</h2><p className="small text-secondary mb-0">{data?.total ?? 0} records</p></div>
        {loading ? <Loading /> : <div className="card-body p-0">
          <DataTable rows={data?.items || []} emptyMessage="No enrollments found." columns={[
            { key: "student_number", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "course_code", label: "Course code" },
            { key: "course_name", label: "Course" },
            { key: "enrollment_date", label: "Enrolled" },
            { key: "status", label: "Status", render: (row) => <span className={`badge text-bg-${row.status === "active" ? "success" : "secondary"}`}>{row.status}</span> },
            { key: "actions", label: "", render: (row) => <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(row)}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => removeEnrollment(row)}>Remove</button></div> },
          ]} />
        </div>}
      </section>
    </>
  );
}
