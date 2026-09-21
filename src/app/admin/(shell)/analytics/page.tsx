"use client";
import { get } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader, StatCard, DataTable } from "@/components/ui/Admin";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useAdminQuery } from "@/components/admin/hooks";

interface AnalyticsData {
  revenueByDay: { date: string; revenuePaise: number }[];
  topItems: { name: string; quantity: number; revenuePaise: number }[];
  categorySplit: { category: string; revenuePaise: number }[];
  totals: { revenue30dPaise: number; orders30d: number; avgOrderPaise: number };
}

const BAR_COLORS = ["#f59a2f", "#35b86b", "#4a90d9", "#f5b942", "#e85d5d", "#9b7ed9", "#5bc0be"];

function Bars14({ days }: { days: { date: string; revenuePaise: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.revenuePaise));
  const W = 700;
  const H = 200;
  const gap = 8;
  const bw = (W - gap * (days.length - 1)) / days.length;
  return (
    <div role="img" aria-label="Revenue over the last 14 days">
      <svg viewBox={`0 0 ${W} ${H + 30}`} className="w-full">
        {days.map((d, i) => {
          const h = Math.max(3, (d.revenuePaise / max) * H);
          const x = i * (bw + gap);
          return (
            <g key={d.date}>
              <title>
                {d.date}: {formatINR(d.revenuePaise)}
              </title>
              <rect x={x} y={H - h} width={bw} height={h} rx={5} fill={i >= days.length - 7 ? "#f59a2f" : "#efe3cd"} />
              {(i % 2 === 0 || i === days.length - 1) && (
                <text x={x + bw / 2} y={H + 20} textAnchor="middle" fontSize={10} fill="#777">
                  {new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-xs text-muted">
        <span className="mr-3"><span className="mr-1 inline-block size-2.5 rounded-sm bg-[#f59a2f]" />Last 7 days</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-[#efe3cd]" />Previous 7 days</span>
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  const { data, loading, error, reload } = useAdminQuery<AnalyticsData>(() =>
    get<AnalyticsData>("/api/admin/analytics"),
  );

  if (loading) return <LoadingState label="Crunching numbers…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  const catTotal = Math.max(1, ...data.categorySplit.map((c) => c.revenuePaise));

  return (
    <div className="animate-fade-up">
      <PageHeader title="Analytics" subtitle="Last 30 days · settled payments" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Revenue (30d)" value={formatINR(data.totals.revenue30dPaise)} icon="💰" tone="success" />
        <StatCard label="Orders (30d)" value={String(data.totals.orders30d)} icon="🧾" tone="primary" />
        <StatCard label="Avg. order value" value={formatINR(data.totals.avgOrderPaise)} icon="📊" tone="info" />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Revenue — last 14 days</CardTitle>
        </CardHeader>
        <CardBody>
          <Bars14 days={data.revenueByDay} />
        </CardBody>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top items by revenue</CardTitle>
          </CardHeader>
          <DataTable
            rows={data.topItems}
            keyOf={(t) => t.name}
            empty={<EmptyState title="No sales yet" hint="Top-selling items will appear here." />}
            columns={[
              { header: "Item", render: (t) => <span className="font-semibold">{t.name}</span> },
              { header: "Sold", render: (t) => <span className="tabular-nums">{t.quantity}</span> },
              {
                header: "Revenue",
                render: (t) => <span className="font-bold tabular-nums">{formatINR(t.revenuePaise)}</span>,
                className: "text-right",
              },
            ]}
          />
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Revenue by category</CardTitle>
          </CardHeader>
          <CardBody>
            {data.categorySplit.length === 0 ? (
              <EmptyState title="No sales yet" hint="Category breakdown will appear here." />
            ) : (
              <ul className="space-y-3" role="img" aria-label="Revenue by category">
                {data.categorySplit.map((c, i) => (
                  <li key={c.category}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-semibold">{c.category}</span>
                      <span className="font-bold tabular-nums">{formatINR(c.revenuePaise)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-cream">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round((c.revenuePaise / catTotal) * 100)}%`,
                          background: BAR_COLORS[i % BAR_COLORS.length],
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
