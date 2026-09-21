"use client";
import Link from "next/link";
import { get } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatCard, PageHeader, DataTable } from "@/components/ui/Admin";
import { StatusBadge, Badge } from "@/components/ui/Badge";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useAdminQuery, formatDateTime } from "@/components/admin/hooks";

interface DashboardData {
  kpis: {
    todayRevenuePaise: number;
    todayOrders: number;
    activeTables: number;
    totalTables: number;
    pendingReservations: number;
  };
  activeOrders: {
    id: string;
    orderNumber: string;
    type: string;
    status: string;
    totalPaise: number;
    tableNumber: string | null;
    customerName: string;
    createdAt: string;
    items: { name: string; quantity: number }[];
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    type: string;
    status: string;
    totalPaise: number;
    paymentStatus: string;
    tableNumber: string | null;
    customerName: string;
    createdAt: string;
  }[];
  revenueByDay: { date: string; revenuePaise: number }[];
  methodSplit: { ONLINE: number; CASH: number; MIXED: number };
}

function RevenueBars({ days }: { days: { date: string; revenuePaise: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.revenuePaise));
  const W = 560;
  const H = 180;
  const gap = 10;
  const bw = (W - gap * (days.length - 1)) / days.length;
  return (
    <div role="img" aria-label="Revenue over the last 7 days">
      <svg viewBox={`0 0 ${W} ${H + 28}`} className="w-full">
        {days.map((d, i) => {
          const h = Math.max(4, (d.revenuePaise / max) * H);
          const x = i * (bw + gap);
          const today = i === days.length - 1;
          return (
            <g key={d.date}>
              <title>
                {d.date}: {formatINR(d.revenuePaise)}
              </title>
              <rect
                x={x}
                y={H - h}
                width={bw}
                height={h}
                rx={6}
                fill={today ? "#f59a2f" : "#f0e4d0"}
              />
              <text
                x={x + bw / 2}
                y={H + 18}
                textAnchor="middle"
                fontSize={10}
                fill="#777"
              >
                {new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function DashboardPage() {
  const { data, loading, error, reload } = useAdminQuery<DashboardData>(() =>
    get<DashboardData>("/api/admin/dashboard"),
    [],
    { pollIntervalMs: 10000 },
  );
  const cash = useAdminQuery<{
    summary: { pendingCashPaise: number; pendingCashCount: number };
  }>(() => get("/api/admin/payments?take=1"), [], { pollIntervalMs: 10000 });

  if (loading) return <LoadingState label="Loading dashboard…" />;
  if (error || !data)
    return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  const { kpis } = data;
  const occupancy =
    kpis.totalTables > 0
      ? Math.round((kpis.activeTables / kpis.totalTables) * 100)
      : 0;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard"
        subtitle={new Intl.DateTimeFormat("en-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(new Date())}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <StatCard label="Revenue today" value={formatINR(kpis.todayRevenuePaise)} icon="💰" tone="success" />
        <StatCard label="Orders today" value={String(kpis.todayOrders)} icon="🧾" tone="primary" />
        <StatCard
          label="Active tables"
          value={`${kpis.activeTables}/${kpis.totalTables}`}
          sub={`${occupancy}% occupied`}
          icon="🪑"
          tone="info"
        />
        <StatCard
          label="Pending reservations"
          value={String(kpis.pendingReservations)}
          icon="📅"
          tone="warning"
        />
        <StatCard
          label="Cash awaiting confirmation"
          value={formatINR(cash.data?.summary.pendingCashPaise ?? 0)}
          sub={`${cash.data?.summary.pendingCashCount ?? 0} payment(s)`}
          icon="💵"
          tone="warning"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Order line</CardTitle>
            <Link href="/admin/orders" className="text-sm font-semibold text-primary-deep hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardBody>
            {data.activeOrders.length === 0 ? (
              <EmptyState title="No active orders" hint="New orders from tables and takeaway will appear here." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.activeOrders.map((o) => (
                  <Link
                    key={o.id}
                    href="/admin/orders"
                    className="rounded-[14px] border border-line p-4 transition-colors hover:border-primary/60"
                  >
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 font-bold">
                        {o.tableNumber ? `Table #${o.tableNumber}` : o.type === "TAKEAWAY" ? "Takeaway" : o.orderNumber}
                        {o.type === "TAKEAWAY" && o.tableNumber && (
                          <Badge tone="info">Takeaway</Badge>
                        )}
                      </p>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-muted">{o.orderNumber}</p>
                    <p className="mt-2 line-clamp-2 text-sm text-muted">
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-muted">{formatDateTime(o.createdAt)}</span>
                      <span className="font-extrabold tabular-nums">{formatINR(o.totalPaise)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Revenue — last 7 days</CardTitle>
            </CardHeader>
            <CardBody>
              <RevenueBars days={data.revenueByDay} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Today by method</CardTitle>
            </CardHeader>
            <CardBody>
              <dl className="space-y-2 text-sm">
                {(
                  [
                    ["Online", data.methodSplit.ONLINE],
                    ["Cash", data.methodSplit.CASH],
                    ["Mixed", data.methodSplit.MIXED],
                  ] as const
                ).map(([label, v]) => (
                  <div key={label} className="flex justify-between">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-bold tabular-nums">{formatINR(v)}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Recent orders</CardTitle>
          <Link href="/admin/orders" className="text-sm font-semibold text-primary-deep hover:underline">
            View all
          </Link>
        </CardHeader>
        <DataTable
          rows={data.recentOrders}
          keyOf={(o) => o.id}
          empty={<EmptyState title="No orders yet" hint="Orders will show up here once customers start ordering." />}
          columns={[
            { header: "Order", render: (o) => <span className="font-mono text-[13px]">{o.orderNumber}</span> },
            {
              header: "Table / Type",
              render: (o) =>
                o.tableNumber ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span>Table #{o.tableNumber}</span>
                    {o.type === "TAKEAWAY" && <Badge tone="info">Takeaway</Badge>}
                  </span>
                ) : o.type === "TAKEAWAY" ? (
                  "Takeaway"
                ) : (
                  "—"
                ),
            },
            { header: "Status", render: (o) => <StatusBadge status={o.status} /> },
            { header: "Payment", render: (o) => <StatusBadge status={o.paymentStatus} /> },
            {
              header: "Total",
              render: (o) => <span className="font-bold tabular-nums">{formatINR(o.totalPaise)}</span>,
              className: "text-right",
            },
            { header: "Time", render: (o) => <span className="text-muted">{formatDateTime(o.createdAt)}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
