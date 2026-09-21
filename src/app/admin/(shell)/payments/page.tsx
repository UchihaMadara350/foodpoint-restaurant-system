"use client";
import { useState } from "react";
import { get, post } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader, DataTable, StatCard } from "@/components/ui/Admin";
import { StatusBadge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/Controls";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate, formatDateTime } from "@/components/admin/hooks";

interface PaymentRow {
  id: string;
  reference: string;
  method: string;
  status: string;
  onlinePaise: number;
  cashPaise: number;
  amountPaise: number;
  razorpayPaymentId: string | null;
  billNumber: string | null;
  tableNumber: string | null;
  orderNumber: string | null;
  orderType: string | null;
  createdAt: string;
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "SUCCESS", label: "Settled" },
  { value: "CASH_CONFIRMED", label: "Cash confirmed" },
  { value: "CASH_PENDING", label: "Cash pending" },
  { value: "PENDING", label: "Pending" },
  { value: "FAILED", label: "Failed" },
] as const;

export default function PaymentsPage() {
  const toast = useToast();
  const [filter, setFilter] = useState<string>("all");
  const [confirmTarget, setConfirmTarget] = useState<PaymentRow | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAdminQuery<{
    payments: PaymentRow[];
    summary: {
      byMethod: { method: string; totalPaise: number; count: number }[];
      pendingCashPaise: number;
      pendingCashCount: number;
    };
  }>(() => get(`/api/admin/payments?${filter !== "all" ? `status=${filter}` : ""}`), [filter], { pollIntervalMs: 10000 });

  async function confirmCash() {
    if (!confirmTarget) return;
    setBusy(true);
    const res = await mutate(() => post(`/api/admin/payments/${confirmTarget.id}/confirm-cash`));
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    toast("success", "Cash payment confirmed. Bill settled.");
    setConfirmTarget(null);
    reload();
  }

  if (loading) return <LoadingState label="Loading payments…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  const byMethod = (m: string) =>
    data.summary.byMethod.find((x) => x.method === m)?.totalPaise ?? 0;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Payments & earnings" subtitle="Settled revenue and cash awaiting confirmation" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Online collected" value={formatINR(byMethod("ONLINE"))} icon="💳" tone="success" />
        <StatCard label="Cash collected" value={formatINR(byMethod("CASH"))} icon="💵" tone="primary" />
        <StatCard label="Mixed collected" value={formatINR(byMethod("MIXED"))} icon="🧾" tone="info" />
        <StatCard
          label="Cash awaiting confirmation"
          value={formatINR(data.summary.pendingCashPaise)}
          sub={`${data.summary.pendingCashCount} payment(s) pending`}
          icon="⏳"
          tone="warning"
        />
      </div>

      <div className="mb-4 mt-6">
        <SegmentedControl
          ariaLabel="Filter payments by status"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({ value: f.value, label: f.label }))}
        />
      </div>

      <Card>
        <DataTable
          rows={data.payments}
          keyOf={(p) => p.id}
          empty={
            <EmptyState title="No payments found" hint="Payments appear here once customers pay." />
          }
          columns={[
            {
              header: "Reference",
              render: (p) => (
                <div>
                  <p className="font-mono text-[13px] font-semibold">{p.reference}</p>
                  <p className="text-xs text-muted">
                    {p.billNumber ?? p.orderNumber ?? "—"}
                    {p.tableNumber ? ` · Table #${p.tableNumber}` : ""}
                    {!p.tableNumber && p.orderType === "TAKEAWAY" ? " · Takeaway" : ""}
                  </p>
                </div>
              ),
            },
            { header: "Method", render: (p) => <span className="font-semibold">{p.method}</span> },
            {
              header: "Split",
              render: (p) => (
                <span className="text-sm tabular-nums">
                  {p.method === "MIXED"
                    ? `${formatINR(p.onlinePaise)} + ${formatINR(p.cashPaise)}`
                    : formatINR(p.amountPaise)}
                </span>
              ),
            },
            { header: "Status", render: (p) => <StatusBadge status={p.status} /> },
            { header: "Time", render: (p) => <span className="whitespace-nowrap text-muted">{formatDateTime(p.createdAt)}</span> },
            {
              header: "Action",
              render: (p) =>
                p.status === "CASH_PENDING" ? (
                  <Button size="sm" variant="success" onClick={() => setConfirmTarget(p)}>
                    Confirm cash
                  </Button>
                ) : (
                  <span className="text-muted">—</span>
                ),
            },
          ]}
        />
      </Card>

      <ConfirmDialog
        open={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={confirmCash}
        title="Confirm cash received?"
        message={`Confirm that ${confirmTarget ? formatINR(confirmTarget.cashPaise) : ""} cash was physically received for ${confirmTarget?.reference}. The bill will be marked paid and the table released.`}
        confirmLabel="Cash received"
        loading={busy}
      />
    </div>
  );
}
