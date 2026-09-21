import { ReactNode } from "react";
import { Card, CardBody } from "./Card";

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: ReactNode;
  tone?: "primary" | "success" | "warning" | "info";
}) {
  const iconBg: Record<string, string> = {
    primary: "bg-primary-soft",
    success: "bg-success-soft",
    warning: "bg-warning-soft",
    info: "bg-info-soft",
  };
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        {icon && (
          <span className={`grid size-12 shrink-0 place-items-center rounded-[10px] text-2xl ${iconBg[tone]}`}>
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-muted">{label}</p>
          <p className="text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
      </CardBody>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function DataTable<T>({
  columns,
  rows,
  keyOf,
  onRowClick,
  empty,
}: {
  columns: { header: string; render: (row: T) => ReactNode; className?: string }[];
  rows: T[];
  keyOf: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
}) {
  if (rows.length === 0) return <>{empty}</>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
            {columns.map((c) => (
              <th key={c.header} className={`px-4 py-3 font-semibold ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={keyOf(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={
                onRowClick
                  ? "cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-cream"
                  : "border-b border-line/60 last:border-0"
              }
            >
              {columns.map((c) => (
                <td key={c.header} className={`px-4 py-3 align-middle ${c.className ?? ""}`}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
