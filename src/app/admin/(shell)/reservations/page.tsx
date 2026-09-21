"use client";
import { useState } from "react";
import { get, patch } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader, DataTable } from "@/components/ui/Admin";
import { StatusBadge } from "@/components/ui/Badge";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { Field, Select } from "@/components/ui/Fields";
import { SegmentedControl } from "@/components/ui/Controls";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate, formatDate } from "@/components/admin/hooks";

interface Reservation {
  id: string;
  date: string;
  timeSlot: string;
  partySize: number;
  name: string;
  phone: string;
  status: string;
  table: { number: string } | null;
  tableId: string | null;
}
interface TableLite {
  id: string;
  number: string;
  capacity: number;
  status: string;
}

const FILTERS = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export default function ReservationsPage() {
  const toast = useToast();
  const [filter, setFilter] = useState<string>("today");
  const [assignTarget, setAssignTarget] = useState<Reservation | null>(null);
  const [assignTableId, setAssignTableId] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAdminQuery<{ reservations: Reservation[] }>(
    () => get(`/api/admin/reservations?filter=${filter}`),
    [filter],
    { pollIntervalMs: 10000 },
  );
  const tables = useAdminQuery<{ tables: TableLite[] }>(() => get("/api/admin/tables"), [], {
    pollIntervalMs: 10000,
  });

  async function setStatus(r: Reservation, status: string) {
    setBusy(true);
    const res = await mutate(() =>
      patch(`/api/admin/reservations?id=${r.id}`, { status }),
    );
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    toast("success", `Reservation ${status.toLowerCase()}.`);
    setCancelTarget(null);
    reload();
  }

  async function assignTable() {
    if (!assignTarget) return;
    setBusy(true);
    const res = await mutate(() =>
      patch(`/api/admin/reservations?id=${assignTarget.id}`, {
        tableId: assignTableId || null,
      }),
    );
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    toast("success", assignTableId ? "Table assigned." : "Table unassigned.");
    setAssignTarget(null);
    reload();
  }

  if (loading) return <LoadingState label="Loading reservations…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;
  const rows = data.reservations;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Table reservations" subtitle={`${rows.length} reservation(s)`} />
      <div className="mb-4">
        <SegmentedControl
          ariaLabel="Filter reservations"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({ value: f.value, label: f.label }))}
        />
      </div>
      <Card>
        <DataTable
          rows={rows}
          keyOf={(r) => r.id}
          empty={
            <EmptyState
              title="No reservations"
              hint={
                filter === "today"
                  ? "Nothing booked for today."
                  : "No reservations match this filter."
              }
            />
          }
          columns={[
            { header: "Date", render: (r) => <span className="font-semibold">{formatDate(r.date)}</span> },
            { header: "Slot", render: (r) => <span className="tabular-nums">{r.timeSlot}</span> },
            { header: "Guest", render: (r) => (
              <span>{r.name} <span className="text-muted">· {r.phone}</span></span>
            ) },
            { header: "Party", render: (r) => <span className="tabular-nums">{r.partySize}</span> },
            { header: "Table", render: (r) => (r.table ? <span className="font-semibold">#{r.table.number}</span> : <span className="text-muted">—</span>) },
            { header: "Status", render: (r) => <StatusBadge status={r.status} /> },
            {
              header: "Actions",
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  {r.status === "PENDING" && (
                    <Button size="sm" variant="success" disabled={busy} onClick={() => setStatus(r, "CONFIRMED")}>
                      Confirm
                    </Button>
                  )}
                  {(r.status === "PENDING" || r.status === "CONFIRMED") && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAssignTarget(r);
                          setAssignTableId(r.tableId ?? "");
                        }}
                      >
                        {r.table ? "Reassign" : "Assign table"}
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setStatus(r, "COMPLETED")}>
                        Complete
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => setCancelTarget(r)}>
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assign table — ${assignTarget?.name}`}>
        <Field label="Table" htmlFor="res-table">
          <Select
            id="res-table"
            value={assignTableId}
            onChange={(e) => setAssignTableId(e.target.value)}
          >
            <option value="">No table</option>
            {(tables.data?.tables ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                Table #{t.number} ({t.capacity} seats){t.status !== "AVAILABLE" ? ` — ${t.status}` : ""}
              </option>
            ))}
          </Select>
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setAssignTarget(null)}>Close</Button>
          <Button loading={busy} onClick={assignTable}>Save</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && setStatus(cancelTarget, "CANCELLED")}
        title="Cancel this reservation?"
        message={`${cancelTarget?.name} · ${cancelTarget?.partySize} guest(s) · ${cancelTarget?.timeSlot}. The guest won't be notified automatically — call them if needed.`}
        confirmLabel="Cancel reservation"
        danger
        loading={busy}
      />
    </div>
  );
}
