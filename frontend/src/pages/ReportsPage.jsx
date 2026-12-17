import { useState } from "react";
import { DataTable, Loading, Notice, PageHeader } from "../components/Ui.jsx";
import { useApiData } from "../hooks/useApiData.js";

const reportOptions = [
  { value: "students", label: "Student list", path: "/api/reports/students" },
  { value: "courses", label: "Course enrollments", path: "/api/reports/course-enrollment" },
  { value: "performance", label: "Academic performance", path: "/api/reports/academic-performance" },
];

export default function ReportsPage() {
  const [report, setReport] = useState(reportOptions[0]);
  const [courseId, setCourseId] = useState("");
  const reportPath = report.value === "students" && courseId
    ? `${report.path}?course_id=${courseId}`
    : report.path;
  const { data, loading, error } = useApiData(reportPath);
  const courses = useApiData("/api/courses");
  const columns = {
    students: [
      { key: "student_number", label: "Student ID" },
      { key: "full_name", label: "Student" },
      { key: "email", label: "Email" },
      { key: "courses", label: "Courses", render: (row) => row.courses || "Unassigned" },
      { key: "status", label: "Status" },
    ],
    courses: [
      { key: "course_code", label: "Code" },
      { key: "course_name", label: "Course" },
      { key: "total_enrollments", label: "Total" },
      { key: "active_enrollments", label: "Active" },
      { key: "completed_enrollments", label: "Completed" },
      { key: "withdrawn_enrollments", label: "Withdrawn" },
    ],
    performance: [
      { key: "student_number", label: "Student ID" },
      { key: "student_name", label: "Student" },
      { key: "course_code", label: "Course" },
      { key: "assessment_count", label: "Assessments" },
      { key: "total_marks", label: "Total", render: (row) => row.maximum_marks ? `${row.total_marks} / ${row.maximum_marks}` : "—" },
      { key: "percentage", label: "Percentage", render: (row) => row.percentage === null ? "—" : `${row.percentage}%` },
      { key: "grade", label: "Grade", render: (row) => row.grade || "—" },
    ],
  };

  return (
    <>
      <PageHeader
        eyebrow="INSIGHTS"
        title="Reports"
        description="Review current student, course, and performance data."
      />
      <Notice>{error || courses.error}</Notice>
      <section className="content-card card border-0 mb-4">
        <div className="card-body p-3 d-flex flex-wrap gap-3 align-items-center">
          <label className="form-label mb-0 fw-medium" htmlFor="report-type">Report type</label>
          <select
            id="report-type"
            className="form-select report-select"
            value={report.value}
            onChange={(event) => setReport(reportOptions.find((item) => item.value === event.target.value))}
          >
            {reportOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
          {report.value === "students" && (
            <select className="form-select report-select" aria-label="Filter student report by course" value={courseId} onChange={(event) => setCourseId(event.target.value)}>
              <option value="">All courses</option>
              {(courses.data?.items || []).map((course) => <option value={course.id} key={course.id}>{course.course_code} · {course.course_name}</option>)}
            </select>
          )}
          <button className="btn btn-outline-secondary" type="button" onClick={() => window.print()}>Print report</button>
        </div>
      </section>
      <section className="content-card card border-0">
        <div className="card-header bg-white border-0 px-4 pt-4">
          <h2 className="h5 mb-1">{report.label}</h2>
          <p className="small text-secondary mb-0">Data is generated from current records.</p>
        </div>
        {loading ? <Loading /> : (
          <div className="card-body p-0">
            <DataTable rows={data?.items || []} columns={columns[report.value]} emptyMessage="There is no data for this report yet." />
          </div>
        )}
      </section>
    </>
  );
}
