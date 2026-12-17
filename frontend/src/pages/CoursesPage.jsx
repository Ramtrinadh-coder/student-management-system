import { useState } from "react";
import { api } from "../api.js";
import { DataTable, FormField, Loading, Notice, PageHeader } from "../components/Ui.jsx";
import { useApiData } from "../hooks/useApiData.js";

function emptyCourse() {
  return { course_code: "", course_name: "", description: "", credits: 3, is_active: true };
}

export default function CoursesPage() {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const path = `/api/courses${search ? `?search=${encodeURIComponent(search)}` : ""}`;
  const { data, loading, error, reload } = useApiData(path);
  const [form, setForm] = useState(emptyCourse);
  const [editingId, setEditingId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [messageVariant, setMessageVariant] = useState("success");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function startCreate() {
    setEditingId(null);
    setForm(emptyCourse());
    setFormError("");
    setFormVisible(true);
  }

  function startEdit(course) {
    setEditingId(course.id);
    setForm({
      course_code: course.course_code,
      course_name: course.course_name,
      description: course.description || "",
      credits: course.credits,
      is_active: Boolean(course.is_active),
    });
    setFormError("");
    setFormVisible(true);
  }

  async function saveCourse(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setMessage("");
    try {
      await api(
        editingId ? `/api/courses/${editingId}` : "/api/courses",
        { method: editingId ? "PUT" : "POST", body: { ...form, credits: Number(form.credits) } },
      );
      setFormVisible(false);
      setMessage(editingId ? "Course updated." : "Course added.");
      setMessageVariant("success");
      reload();
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeCourse(course) {
    if (!window.confirm(`Delete ${course.course_name}? Courses with enrollments must be deactivated instead.`)) return;
    try {
      await api(`/api/courses/${course.id}`, { method: "DELETE" });
      setMessage("Course deleted.");
      setMessageVariant("success");
      reload();
    } catch (requestError) {
      setMessage(requestError.message);
      setMessageVariant("danger");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="CATALOG"
        title="Courses"
        description="Manage the courses available for enrollment."
        action={<button className="btn btn-primary" onClick={startCreate}>＋ Add course</button>}
      />
      <Notice variant={messageVariant} onClose={() => setMessage("")}>{message}</Notice>
      <Notice>{error}</Notice>
      <section className="content-card card border-0 mb-4">
        <div className="card-body p-3">
          <form className="d-flex gap-2" onSubmit={(event) => { event.preventDefault(); setSearch(searchText.trim()); }}>
            <input className="form-control" aria-label="Search courses" placeholder="Search course code or name" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            <button className="btn btn-outline-secondary" type="submit">Search</button>
          </form>
        </div>
      </section>

      {formVisible && (
        <section className="content-card card border-0 mb-4">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between mb-3">
              <h2 className="h5">{editingId ? "Edit course" : "Add course"}</h2>
              <button className="btn-close" aria-label="Close form" onClick={() => setFormVisible(false)} />
            </div>
            <Notice>{formError}</Notice>
            <form className="row g-3" onSubmit={saveCourse}>
              <div className="col-12 col-md-4"><FormField label="Course code"><input className="form-control text-uppercase" required maxLength="30" value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-5"><FormField label="Course name"><input className="form-control" required maxLength="160" value={form.course_name} onChange={(e) => setForm({ ...form, course_name: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-3"><FormField label="Credits"><input className="form-control" type="number" min="1" max="60" required value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} /></FormField></div>
              <div className="col-12"><FormField label="Description"><textarea className="form-control" rows="3" maxLength="5000" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></FormField></div>
              <div className="col-12"><label className="form-check"><input className="form-check-input" type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /><span className="form-check-label">Course is available for enrollment</span></label></div>
              <div className="col-12 d-flex gap-2"><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add course"}</button><button className="btn btn-light" type="button" onClick={() => setFormVisible(false)}>Cancel</button></div>
            </form>
          </div>
        </section>
      )}

      <section className="content-card card border-0">
        <div className="card-header bg-white border-0 px-4 pt-4"><h2 className="h5 mb-1">Course catalog</h2><p className="small text-secondary mb-0">{data?.items?.length || 0} courses</p></div>
        {loading ? <Loading /> : <div className="card-body p-0">
          <DataTable rows={data?.items || []} emptyMessage="No courses match your search." columns={[
            { key: "course_code", label: "Code" },
            { key: "course_name", label: "Course" },
            { key: "credits", label: "Credits" },
            { key: "enrollment_count", label: "Enrollments" },
            { key: "is_active", label: "Availability", render: (row) => <span className={`badge text-bg-${row.is_active ? "success" : "secondary"}`}>{row.is_active ? "Active" : "Inactive"}</span> },
            { key: "actions", label: "", render: (row) => <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(row)}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => removeCourse(row)}>Delete</button></div> },
          ]} />
        </div>}
      </section>
    </>
  );
}
