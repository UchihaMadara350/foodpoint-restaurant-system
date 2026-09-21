"use client";
import { FormEvent, useState } from "react";
import { get, post, patch, del } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Admin";
import { StatusBadge } from "@/components/ui/Badge";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Fields";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate, formatDateTime } from "@/components/admin/hooks";

interface TableSession {
  id: string;
  status: string;
  startedAt: string;
  customerName: string;
  orderCount: number;
  totalPaise: number;
  bill: { billNumber: string; status: string; totalPaise: number } | null;
}
interface DiningTable {
  id: string;
  number: string;
  capacity: number;
  status: string;
  isActive: boolean;
  qrTokenVersion: number;
  session: TableSession | null;
}

const TABLE_STATUSES = ["AVAILABLE", "OCCUPIED", "RESERVED", "MAINTENANCE"];

function TableForm({
  initial,
  onDone,
}: {
  initial?: Partial<DiningTable>;
  onDone: () => void;
}) {
  const toast = useToast();
  const [number, setNumber] = useState(initial?.number ?? "");
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 4));
  const [status, setStatus] = useState(initial?.status ?? "AVAILABLE");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cap = Number(capacity);
    if (!number.trim()) return setError("Table number is required.");
    if (!Number.isInteger(cap) || cap < 1 || cap > 50)
      return setError("Capacity must be between 1 and 50.");
    setSaving(true);
    setError(null);
    const res = initial?.id
      ? await mutate(() =>
          patch(`/api/admin/tables/${initial.id}`, { number: number.trim(), capacity: cap, status }),
        )
      : await mutate(() =>
          post("/api/admin/tables", { number: number.trim(), capacity: cap, status }),
        );
    setSaving(false);
    if (!res.ok) return setError(res.message);
    toast("success", initial?.id ? "Table updated." : "Table added.");
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Table number" htmlFor="t-number" required>
        <Input id="t-number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="e.g. 01" />
      </Field>
      <Field label="Capacity (seats)" htmlFor="t-cap" required>
        <Input id="t-cap" type="number" min={1} max={50} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      </Field>
      <Field label="Status" htmlFor="t-status">
        <Select id="t-status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {TABLE_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <Button type="submit" loading={saving} className="w-full">
        {initial?.id ? "Save changes" : "Add table"}
      </Button>
    </form>
  );
}

export default function TablesPage() {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<DiningTable | null>(null);
  const [clearTarget, setClearTarget] = useState<DiningTable | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DiningTable | null>(null);
  const [regenTarget, setRegenTarget] = useState<DiningTable | null>(null);
  const [regenResult, setRegenResult] = useState<{ tableNumber: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAdminQuery<{ tables: DiningTable[] }>(() =>
    get("/api/admin/tables"),
    [],
    { pollIntervalMs: 10000 },
  );

  async function clearSession() {
    if (!clearTarget) return;
    setBusy(true);
    const res = await mutate(() =>
      post(`/api/admin/tables/${clearTarget.id}/clear-session`, { confirmed: true }),
    );
    setBusy(false);
    if (!res.ok) {
      toast("error", res.message);
      return;
    }
    toast("success", `Table ${clearTarget.number} cleared. History preserved.`);
    setClearTarget(null);
    reload();
  }

  async function regenerateQr() {
    if (!regenTarget) return;
    setBusy(true);
    const res = await mutate(() => post<{ tableNumber: string; url: string }>(`/api/admin/tables/${regenTarget.id}/qr`));
    setBusy(false);
    if (!res.ok) {
      toast("error", res.message);
      return;
    }
    setRegenResult(res.data);
    setRegenTarget(null);
  }

  async function downloadQr(table: DiningTable) {
    try {
      const res = await fetch(`/api/admin/tables/${table.id}/qr`);
      if (!res.ok) throw new Error("Download failed.");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `table-${table.number}-qr.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
      toast("success", "QR code downloaded.");
    } catch {
      toast("error", "Could not download the QR code.");
    }
  }

  async function deleteTable() {
    if (!deleteTarget) return;
    setBusy(true);
    const res = await mutate(() => del(`/api/admin/tables/${deleteTarget.id}`));
    setBusy(false);
    if (!res.ok) {
      toast("error", res.message);
      return;
    }
    toast("success", `Table ${deleteTarget.number} deleted.`);
    setDeleteTarget(null);
    reload();
  }

  if (loading) return <LoadingState label="Loading tables…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Tables & QR"
        subtitle={`${data.tables.length} table(s)`}
        actions={<Button onClick={() => setShowAdd(true)}>+ Add table</Button>}
      />

      {data.tables.length === 0 ? (
        <EmptyState
          title="No tables yet"
          hint="Add your first table to generate its QR code."
          action={<Button onClick={() => setShowAdd(true)}>Add table</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.tables.map((t) => (
            <Card key={t.id}>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-lg font-extrabold">Table #{t.number}</p>
                    <p className="text-sm text-muted">{t.capacity} seats · QR v{t.qrTokenVersion}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>

                {t.session ? (
                  <div className="mt-3 rounded-[10px] bg-warning-soft px-3 py-2.5 text-sm">
                    <p className="font-bold">
                      {t.session.customerName || "Guest"} · {t.session.orderCount} order(s)
                    </p>
                    <p className="text-muted">
                      Since {formatDateTime(t.session.startedAt)} ·{" "}
                      <span className="font-bold text-ink tabular-nums">{formatINR(t.session.totalPaise)}</span>
                    </p>
                    {t.session.bill && (
                      <p className="mt-1">
                        Bill <span className="font-mono">{t.session.bill.billNumber}</span>{" "}
                        <StatusBadge status={t.session.bill.status} />
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 rounded-[10px] bg-success-soft px-3 py-2.5 text-sm font-medium text-success">
                    Free — no active session
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {t.session && (
                    <Button size="sm" variant="danger" onClick={() => setClearTarget(t)}>
                      Clear session
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setRegenTarget(t)}>
                    Regenerate QR
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => downloadQr(t)}>
                    ⬇ QR
                  </Button>
                  <div className="ml-auto flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit table ${t.number}`}>
                      ✏️
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(t)} aria-label={`Delete table ${t.number}`}>
                      🗑
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add table">
        <TableForm onDone={() => { setShowAdd(false); reload(); }} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit table ${editing?.number ?? ""}`}>
        {editing && <TableForm initial={editing} onDone={() => { setEditing(null); reload(); }} />}
      </Modal>

      <ConfirmDialog
        open={!!clearTarget}
        onClose={() => setClearTarget(null)}
        onConfirm={clearSession}
        title={`Clear table ${clearTarget?.number}?`}
        message="The active session ends and the table becomes available. Orders, bills and payments stay in history."
        confirmLabel="Clear session"
        danger
        loading={busy}
      />
      <ConfirmDialog
        open={!!regenTarget}
        onClose={() => setRegenTarget(null)}
        onConfirm={regenerateQr}
        title={`Regenerate QR for table ${regenTarget?.number}?`}
        message="The old QR code stops working immediately. You'll need to print and place the new one."
        confirmLabel="Regenerate"
        loading={busy}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteTable}
        title={`Delete table ${deleteTarget?.number}?`}
        message="This cannot be undone. Tables with an active session cannot be deleted."
        confirmLabel="Delete"
        danger
        loading={busy}
      />

      <Modal open={!!regenResult} onClose={() => setRegenResult(null)} title={`New QR — table ${regenResult?.tableNumber}`}>
        {regenResult && (
          <div>
            <p className="text-sm text-muted">
              Print this QR and place it on the table. The previous code no longer works.
            </p>
            <p className="mt-3 break-all rounded-[10px] bg-cream px-4 py-3 font-mono text-sm">{regenResult.url}</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard.writeText(regenResult.url);
                  toast("success", "Link copied.");
                }}
              >
                Copy link
              </Button>
              <Button onClick={() => setRegenResult(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
