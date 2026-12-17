export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="page-header d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
      <div>
        <div className="eyebrow mb-2">{eyebrow}</div>
        <h1 className="h2 mb-1">{title}</h1>
        {description && <p className="text-secondary mb-0">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ children, variant = "danger", onClose }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${variant} d-flex align-items-center justify-content-between`} role="alert">
      <span>{children}</span>
      {onClose && (
        <button className="btn-close ms-3" type="button" aria-label="Dismiss" onClick={onClose} />
      )}
    </div>
  );
}

export function Loading({ label = "Loading..." }) {
  return (
    <div className="py-5 text-center text-secondary" role="status">
      <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ children = "No records found." }) {
  return <div className="empty-state text-center text-secondary py-5">{children}</div>;
}

export function DataTable({ columns, rows, rowKey = "id", emptyMessage }) {
  if (!rows.length) return <EmptyState>{emptyMessage}</EmptyState>;

  return (
    <div className="table-responsive">
      <table className="table align-middle data-table mb-0">
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]}>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.render ? column.render(row) : (row[column.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FormField({ label, children, hint }) {
  return (
    <label className="form-field d-block">
      <span className="form-label fw-medium">{label}</span>
      {children}
      {hint && <span className="form-text">{hint}</span>}
    </label>
  );
}
