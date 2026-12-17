import { useApiData } from "../hooks/useApiData.js";
import { DataTable, Loading, Notice, PageHeader } from "../components/Ui.jsx";

const statCards = [
  { key: "students", label: "Total students", detail: "active_students", detailLabel: "active" },
  { key: "courses", label: "Courses", detail: "active_courses", detailLabel: "active" },
  { key: "enrollments", label: "Enrollments", detail: "active_enrollments", detailLabel: "active" },
];

export default function DashboardPage() {
  const { data, loading, error } = useApiData("/api/dashboard");

  return (
    <>
      <PageHeader
        eyebrow="OVERVIEW"
        title="Dashboard"
        description="A live snapshot of your student administration."
      />
      <Notice>{error}</Notice>
      {loading && <Loading label="Loading dashboard..." />}
      {data && (
        <>
          <section className="row g-3 mb-4" aria-label="Key statistics">
            {statCards.map((card) => (
              <div className="col-12 col-md-4" key={card.key}>
                <article className="stat-card card border-0 h-100">
                  <div className="card-body p-4">
                    <div className="stat-label">{card.label}</div>
                    <div className="stat-value">{data.stats[card.key]}</div>
                    <div className="stat-detail">
                      <span className="stat-dot" aria-hidden="true" />
                      {data.stats[card.detail]} {card.detailLabel}
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </section>

          <section className="content-card card border-0">
            <div className="card-header bg-white border-0 px-4 pt-4">
              <h2 className="h5 mb-1">Recent student registrations</h2>
              <p className="small text-secondary mb-0">The latest students added to the system.</p>
            </div>
            <div className="card-body p-0">
              <DataTable
                rows={data.recent_students}
                emptyMessage="No students have been added yet."
                columns={[
                  { key: "student_number", label: "Student ID" },
                  { key: "full_name", label: "Student" },
                  { key: "email", label: "Email" },
                  { key: "enrollment_date", label: "Enrollment date" },
                  {
                    key: "status",
                    label: "Status",
                    render: (row) => <span className={`badge text-bg-${row.status === "active" ? "success" : "secondary"}`}>{row.status}</span>,
                  },
                ]}
              />
            </div>
          </section>

          <section className="mt-4">
            <h2 className="h6 text-secondary mb-3">Student status</h2>
            <div className="d-flex flex-wrap gap-2">
              {data.student_status.map((item) => (
                <span className="status-chip" key={item.status}>
                  {item.status}<strong>{item.total}</strong>
                </span>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
