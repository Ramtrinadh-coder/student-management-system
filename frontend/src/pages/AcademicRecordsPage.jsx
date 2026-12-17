import { useState } from "react";
import { api } from "../api.js";
import { DataTable, FormField, Loading, Notice, PageHeader } from "../components/Ui.jsx";
import { useApiData } from "../hooks/useApiData.js";

function emptyForm() {
  return { enrollment_id: "", assessment_name: "", marks_obtained: "", maximum_marks: "100" };
}

export default function AcademicRecordsPage() {
  const { data, loading, error, reload } = useApiData("/api/academic-records?page_size=100");
  const performance = useApiData("/api/academic-records/performance");
  const enrollments = useApiData("/api/enrollments?page_size=100&status=active");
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

  function startEdit(record) {
    setEditingId(record.id);
    setForm({
      enrollment_id: String(record.enrollment_id),
      assessment_name: record.assessment_name,
      marks_obtained: String(record.marks_obtained),
      maximum_marks: String(record.maximum_marks),
    });
    setFormError("");
    setFormVisible(true);
  }

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setMessage("");
    const body = {
      assessment_name: form.assessment_name,
      marks_obtained: Number(form.marks_obtained),
      maximum_marks: Number(form.maximum_marks),
      ...(!editingId && { enrollment_id: Number(form.enrollment_id) }),
    };
    try {
      await api(
        editingId ? `/api/academic-records/${editingId}` : "/api/academic-records",
        { method: editingId ? "PUT" : "POST", body },
      );
      setFormVisible(false);
      setMessage(editingId ? "Assessment updated." : "Assessment recorded.");
      setMessageVariant("success");
      reload();
      performance.reload();
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeRecord(record) {
    if (!window.confirm(`Delete the ${record.assessment_name} assessment for ${record.student_name}?`)) return;
    try {
      await api(`/api/academic-records/${record.id}`, { method: "DELETE" });
      setMessage("Assessment deleted.");
      setMessageVariant("success");
      reload();
      performance.reload();
    } catch (requestError) {
      setMessage(requestError.message);
      setMessageVariant("danger");
    }
  }

  const activeEnrollments = (enrollments.data?.items || []).filter((item) => item.status === "active");
  return (
    <>
      <PageHeader
        eyebrow="ACADEMICS"
        title="Academic records"
        description="Record assessments and review calculated course performance."
        action={<button className="btn btn-primary" onClick={startCreate}>＋ Record assessment</button>}
      />
      <Notice variant={messageVariant} onClose={() => setMessage("")}>{message}</Notice>
      <Notice>{error || performance.error || enrollments.error}</Notice>

      {formVisible && (
        <section className="content-card card border-0 mb-4">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between mb-3">
              <h2 className="h5">{editingId ? "Edit assessment" : "Record assessment"}</h2>
              <button className="btn-close" aria-label="Close form" onClick={() => setFormVisible(false)} />
            </div>
            <Notice>{formError}</Notice>
            <form className="row g-3" onSubmit={saveRecord}>
              {!editingId && (
                <div className="col-12">
                  <FormField label="Student and course">
                    <select className="form-select" required value={form.enrollment_id} onChange={(e) => setForm({ ...form, enrollment_id: e.target.value })}>
                      <option value="">Select an active enrollment</option>
                      {activeEnrollments.map((item) => <option value={item.id} key={item.id}>{item.student_number} · {item.student_name} — {item.course_code} {item.course_name}</option>)}
                    </select>
                  </FormField>
                </div>
              )}
              <div className="col-12 col-md-4"><FormField label="Assessment name"><input className="form-control" required maxLength="100" value={form.assessment_name} onChange={(e) => setForm({ ...form, assessment_name: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Marks obtained"><input className="form-control" type="number" min="0" step="0.01" required value={form.marks_obtained} onChange={(e) => setForm({ ...form, marks_obtained: e.target.value })} /></FormField></div>
              <div className="col-12 col-md-4"><FormField label="Maximum marks"><input className="form-control" type="number" min="1" step="0.01" required value={form.maximum_marks} onChange={(e) => setForm({ ...form, maximum_marks: e.target.value })} /></FormField></div>
              <div className="col-12 d-flex gap-2"><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Record marks"}</button><button className="btn btn-light" type="button" onClick={() => setFormVisible(false)}>Cancel</button></div>
            </form>
          </div>
        </section>
      )}

      <section className="content-card card border-0 mb-4">
        <div className="card-header bg-white border-0 px-4 pt-4"><h2 className="h5 mb-1">Assessment register</h2><p className="small text-secondary mb-0">{data?.total ?? 0} records</p></div>
        {loading ? <Loading /> : <div className="card-body p-0">
          <DataTable rows={data?.items || []} emptyMessage="No assessments have been recorded." columns={[
            { key: "student_number", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "course_code", label: "Course" },
            { key: "assessment_name", label: "Assessment" },
            { key: "marks_obtained", label: "Score", render: (row) => `${row.marks_obtained} / ${row.maximum_marks}` },
            { key: "actions", label: "", render: (row) => <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => startEdit(row)}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => removeRecord(row)}>Delete</button></div> },
          ]} />
        </div>}
      </section>

      <section className="content-card card border-0">
        <div className="card-header bg-white border-0 px-4 pt-4"><h2 className="h5 mb-1">Course performance</h2><p className="small text-secondary mb-0">Percentages aggregate all assessments per enrollment.</p></div>
        {performance.loading ? <Loading /> : <div className="card-body p-0">
          <DataTable rows={performance.data?.items || []} emptyMessage="No enrollments are available for performance reporting." columns={[
            { key: "student_number", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "course_code", label: "Course" },
            { key: "assessment_count", label: "Assessments" },
            { key: "total_marks", label: "Total", render: (row) => row.maximum_marks ? `${row.total_marks} / ${row.maximum_marks}` : "—" },
            { key: "percentage", label: "Percentage", render: (row) => row.percentage === null ? "—" : `${row.percentage}%` },
            { key: "grade", label: "Grade", render: (row) => row.grade || "—" },
          ]} />
        </div>}
      </section>
    </>
  );
}
