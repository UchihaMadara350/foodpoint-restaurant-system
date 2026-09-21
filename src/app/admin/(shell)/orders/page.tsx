"use client";
import { useState } from "react";
import { get, patch } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader, DataTable } from "@/components/ui/Admin";
import { StatusBadge, Badge } from "@/components/ui/Badge";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { SearchInput, SegmentedControl } from "@/components/ui/Controls";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { Receipt } from "@/components/admin/Receipt";
import { useAdminQuery, mutate, formatDateTime } from "@/components/admin/hooks";

interface OrderItem {
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  note: string;
  addOns: { name: string; quantity: number }[];
}
interface AdminOrder {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  paymentStatus: string;
  tableNumber: string | null;
  customerName: string;
  customerPhone: string;
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  createdAt: string;
  items: OrderItem[];
  payments: { method: string; status: string; amountPaise: number }[];
}

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "RECEIVED", label: "Received" },
  { value: "SERVED", label: "Served" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

export default function OrdersPage() {
  const toast = useToast();
  const [status, setStatus] = useState<string>("all");
  const [type, setType] = useState<string>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const query = [
    status !== "all" ? `status=${status}` : "",
    type !== "all" ? `type=${type}` : "",
    q.trim() ? `q=${encodeURIComponent(q.trim())}` : "",
    "take=100",
  ]
    .filter(Boolean)
    .join("&");

  const { data, loading, error, reload } = useAdminQuery<{ orders: AdminOrder[] }>(
    () => get(`/api/admin/orders?${query}`),
    [query],
    { pollIntervalMs: 10000 },
  );

  async function transition(id: string, next: string) {
    setActionLoading(true);
    const res = await mutate(() => patch(`/api/admin/orders/${id}`, { status: next }));
    setActionLoading(false);
    if (!res.ok) {
      toast("error", res.message);
      return;
    }
    toast("success", `Order marked ${next.toLowerCase()}.`);
    setSelected((s) => (s && s.id === id ? { ...s, status: next } : s));
    setConfirmCancel(false);
    reload();
  }

  function openReceipt() {
    setTimeout(() => window.print(), 50);
  }

  if (loading && !data) return <LoadingState label="Loading orders…" />;
  if (error) return <ErrorState hint={error} onRetry={reload} />;
  const orders = data?.orders ?? [];

  return (
    <div className="animate-fade-up">
      <PageHeader title="Orders" subtitle={`${orders.length} order(s) shown`} />

      <div className="no-print mb-4 flex flex-col gap-3">
        <SegmentedControl
          ariaLabel="Filter by status"
          value={status}
          onChange={setStatus}
          options={STATUS_TABS.map((t) => ({ value: t.value, label: t.label }))}
        />
        <div className="flex flex-wrap gap-3">
          <SegmentedControl
            ariaLabel="Filter by type"
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "All types" },
              { value: "DINE_IN", label: "Dine-in" },
              { value: "TAKEAWAY", label: "Takeaway" },
            ]}
          />
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search order no., name, phone…"
            className="min-w-56 flex-1 sm:max-w-xs"
          />
        </div>
      </div>

      <Card className="no-print">
        <DataTable
          rows={orders}
          keyOf={(o) => o.id}
          onRowClick={setSelected}
          empty={
            <EmptyState
              title="No orders found"
              hint="Try a different filter, or wait for new orders to come in."
            />
          }
          columns={[
            { header: "Order", render: (o) => <span className="font-mono text-[13px] font-semibold">{o.orderNumber}</span> },
            {
              header: "Table / Type",
              render: (o) =>
                o.tableNumber ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-semibold">Table #{o.tableNumber}</span>
                    {o.type === "TAKEAWAY" && <Badge tone="info">Takeaway</Badge>}
                  </span>
                ) : (
                  <span className="text-muted">Takeaway</span>
                ),
            },
            { header: "Customer", render: (o) => o.customerName || <span className="text-muted">—</span> },
            { header: "Status", render: (o) => <StatusBadge status={o.status} /> },
            { header: "Payment", render: (o) => <StatusBadge status={o.paymentStatus} /> },
            {
              header: "Total",
              render: (o) => <span className="font-bold tabular-nums">{formatINR(o.totalPaise)}</span>,
              className: "text-right",
            },
            { header: "Placed", render: (o) => <span className="whitespace-nowrap text-muted">{formatDateTime(o.createdAt)}</span> },
          ]}
        />
      </Card>

      {/* Detail modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `Order ${selected.orderNumber}` : ""} wide>
        {selected && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <StatusBadge status={selected.paymentStatus} />
              <span className="ml-auto text-sm text-muted">{formatDateTime(selected.createdAt)}</span>
            </div>
            <dl className="mb-4 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-[10px] bg-cream px-3 py-2">
                <dt className="text-xs text-muted">Table / Type</dt>
                <dd className="font-semibold">
                  {selected.tableNumber ? `Table #${selected.tableNumber}` : "Takeaway"}
                  {selected.type === "TAKEAWAY" && selected.tableNumber && (
                    <>
                      {" "}
                      <Badge tone="info">Takeaway</Badge>
                    </>
                  )}
                </dd>
              </div>
              <div className="rounded-[10px] bg-cream px-3 py-2">
                <dt className="text-xs text-muted">Customer</dt>
                <dd className="font-semibold">{selected.customerName || "—"} {selected.customerPhone && <span className="font-normal text-muted">· {selected.customerPhone}</span>}</dd>
              </div>
            </dl>
            <ul className="divide-y divide-line/60 rounded-[14px] border border-line">
              {selected.items.map((it, i) => (
                <li key={i} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">{it.quantity}× {it.name}</p>
                    {it.addOns.map((a) => (
                      <p key={a.name} className="text-xs text-muted">+ {a.quantity}× {a.name}</p>
                    ))}
                    {it.note && <p className="text-xs italic text-muted">“{it.note}”</p>}
                  </div>
                  <p className="text-sm font-bold tabular-nums">{formatINR(it.lineTotalPaise)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{formatINR(selected.subtotalPaise)}</dd></div>
              {selected.discountPaise > 0 && <div className="flex justify-between text-success"><dt>Discount</dt><dd className="tabular-nums">−{formatINR(selected.discountPaise)}</dd></div>}
              {selected.taxPaise > 0 && <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd className="tabular-nums">{formatINR(selected.taxPaise)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold"><dt>Total</dt><dd className="tabular-nums">{formatINR(selected.totalPaise)}</dd></div>
            </dl>
            {selected.payments.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Payments</p>
                <div className="flex flex-wrap gap-2">
                  {selected.payments.map((p, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-xs font-semibold">
                      {p.method} · {formatINR(p.amountPaise)} <StatusBadge status={p.status} />
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="no-print mt-6 flex flex-wrap justify-end gap-2">
              {selected.status === "RECEIVED" && (
                <Button size="sm" variant="success" loading={actionLoading} onClick={() => transition(selected.id, "SERVED")}>
                  Mark served
                </Button>
              )}
              {selected.status !== "CANCELLED" && (
                <Button size="sm" variant="danger" onClick={() => setConfirmCancel(true)}>
                  Cancel order
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={openReceipt}>
                🖨 Print receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => selected && transition(selected.id, "CANCELLED")}
        title="Cancel this order?"
        message="The order will be marked cancelled. Payments already collected are not refunded automatically."
        confirmLabel="Cancel order"
        danger
        loading={actionLoading}
      />

      {/* Printable receipt */}
      {selected && (
        <div className="hidden print:block">
          <Receipt
            title="FoodPoint"
            number={selected.orderNumber}
            meta={[
              { label: "Table / Type", value: selected.tableNumber ? `Table #${selected.tableNumber}` : "Takeaway" },
              { label: "Customer", value: selected.customerName || "—" },
              { label: "Placed", value: formatDateTime(selected.createdAt) },
            ]}
            items={selected.items}
            subtotalPaise={selected.subtotalPaise}
            discountPaise={selected.discountPaise}
            taxPaise={selected.taxPaise}
            totalPaise={selected.totalPaise}
          />
        </div>
      )}
    </div>
  );
}
