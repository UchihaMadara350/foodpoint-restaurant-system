"use client";
import { FormEvent, useState } from "react";
import { get, post, patch, del } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader, DataTable } from "@/components/ui/Admin";
import { Badge } from "@/components/ui/Badge";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Fields";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate, formatDate } from "@/components/admin/hooks";

interface Offer {
  id: string;
  name: string;
  code: string;
  type: "PERCENT" | "FLAT";
  valueBps: number;
  valuePaise: number;
  categoryId: string | null;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  _count?: { usages: number };
}

function OfferForm({
  offer,
  onDone,
}: {
  offer?: Offer;
  onDone: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(offer?.name ?? "");
  const [code, setCode] = useState(offer?.code ?? "");
  const [type, setType] = useState<"PERCENT" | "FLAT">(offer?.type ?? "PERCENT");
  const [percent, setPercent] = useState(offer ? String(offer.valueBps / 100) : "10");
  const [flat, setFlat] = useState(offer ? String(offer.valuePaise / 100) : "");
  const [minOrder, setMinOrder] = useState(offer ? String(offer.minOrderPaise / 100) : "0");
  const [maxDiscount, setMaxDiscount] = useState(
    offer?.maxDiscountPaise != null ? String(offer.maxDiscountPaise / 100) : "",
  );
  const [startsAt, setStartsAt] = useState(
    offer ? offer.startsAt.slice(0, 16) : new Date().toISOString().slice(0, 16),
  );
  const [endsAt, setEndsAt] = useState(
    offer ? offer.endsAt.slice(0, 16) : new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 16),
  );
  const [isActive, setIsActive] = useState(offer?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required.");
    if (!code.trim()) return setError("Code is required.");
    const valueBps = type === "PERCENT" ? Math.round(Number(percent) * 100) : 0;
    const valuePaise = type === "FLAT" ? Math.round(Number(flat) * 100) : 0;
    if (type === "PERCENT" && (!Number.isFinite(valueBps) || valueBps <= 0 || valueBps > 10000))
      return setError("Enter a percentage between 0 and 100.");
    if (type === "FLAT" && (!Number.isFinite(valuePaise) || valuePaise <= 0))
      return setError("Enter a valid flat discount.");
    const minOrderPaise = Math.round(Number(minOrder || 0) * 100);
    if (!Number.isFinite(minOrderPaise) || minOrderPaise < 0)
      return setError("Enter a valid minimum order value.");
    const maxDiscountPaise = maxDiscount.trim() ? Math.round(Number(maxDiscount) * 100) : null;
    if (maxDiscountPaise != null && (!Number.isFinite(maxDiscountPaise) || maxDiscountPaise <= 0))
      return setError("Enter a valid discount cap.");
    if (!startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt))
      return setError("End date must be after the start date.");

    setSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      code: code.trim(),
      type,
      valueBps,
      valuePaise,
      minOrderPaise,
      maxDiscountPaise,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      isActive,
    };
    const res = offer
      ? await mutate(() => patch(`/api/admin/offers/${offer.id}`, payload))
      : await mutate(() => post("/api/admin/offers", payload));
    setSaving(false);
    if (!res.ok) return setError(res.message);
    toast("success", offer ? "Offer updated." : "Offer created.");
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="of-name" required>
          <Input id="of-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Weekend Special" />
        </Field>
        <Field label="Code" htmlFor="of-code" hint="Customers type this at checkout." required>
          <Input id="of-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className="font-mono uppercase" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="of-type">
          <Select id="of-type" value={type} onChange={(e) => setType(e.target.value as "PERCENT" | "FLAT")}>
            <option value="PERCENT">Percentage off</option>
            <option value="FLAT">Flat amount off</option>
          </Select>
        </Field>
        {type === "PERCENT" ? (
          <Field label="Discount (%)" htmlFor="of-pct" required>
            <Input id="of-pct" type="number" min="1" max="100" step="0.5" value={percent} onChange={(e) => setPercent(e.target.value)} />
          </Field>
        ) : (
          <Field label="Discount (₹)" htmlFor="of-flat" required>
            <Input id="of-flat" type="number" min="1" step="1" value={flat} onChange={(e) => setFlat(e.target.value)} />
          </Field>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Min. order (₹)" htmlFor="of-min" hint="0 = no minimum.">
          <Input id="of-min" type="number" min="0" step="1" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
        </Field>
        <Field label="Max. discount (₹)" htmlFor="of-max" hint="Caps percentage discounts. Blank = no cap.">
          <Input id="of-max" type="number" min="0" step="1" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts at" htmlFor="of-start" required>
          <Input id="of-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </Field>
        <Field label="Ends at" htmlFor="of-end" required>
          <Input id="of-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </Field>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-4 accent-[#f59a2f]" />
        Active
      </label>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <Button type="submit" loading={saving} className="w-full">
        {offer ? "Save changes" : "Create offer"}
      </Button>
    </form>
  );
}

export default function OffersPage() {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Offer | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAdminQuery<{ offers: Offer[] }>(() =>
    get("/api/admin/offers"),
  );

  async function toggleActive(o: Offer) {
    const res = await mutate(() => patch(`/api/admin/offers/${o.id}`, { isActive: !o.isActive }));
    if (!res.ok) return toast("error", res.message);
    toast("success", o.isActive ? "Offer paused." : "Offer activated.");
    reload();
  }

  async function deleteOffer() {
    if (!deleteTarget) return;
    setBusy(true);
    const res = await mutate(() => del(`/api/admin/offers/${deleteTarget.id}`));
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    toast("success", "Offer deleted.");
    setDeleteTarget(null);
    reload();
  }

  if (loading) return <LoadingState label="Loading offers…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Offers & discounts"
        subtitle="Promo codes customers can apply at checkout"
        actions={<Button onClick={() => setShowAdd(true)}>+ New offer</Button>}
      />
      <Card>
        <DataTable
          rows={data.offers}
          keyOf={(o) => o.id}
          empty={
            <EmptyState
              title="No offers yet"
              hint="Create a promo code to reward your customers."
              action={<Button onClick={() => setShowAdd(true)}>New offer</Button>}
            />
          }
          columns={[
            {
              header: "Offer",
              render: (o) => (
                <div>
                  <p className="font-bold">{o.name}</p>
                  <p className="font-mono text-xs text-muted">{o.code}</p>
                </div>
              ),
            },
            {
              header: "Discount",
              render: (o) => (
                <span className="font-semibold">
                  {o.type === "PERCENT" ? `${o.valueBps / 100}%` : formatINR(o.valuePaise)}
                  {o.maxDiscountPaise != null && o.type === "PERCENT" && (
                    <span className="font-normal text-muted"> (cap {formatINR(o.maxDiscountPaise)})</span>
                  )}
                </span>
              ),
            },
            { header: "Min. order", render: (o) => <span className="tabular-nums">{formatINR(o.minOrderPaise)}</span> },
            { header: "Valid", render: (o) => <span className="whitespace-nowrap text-muted">{formatDate(o.startsAt)} → {formatDate(o.endsAt)}</span> },
            { header: "Uses", render: (o) => <span className="tabular-nums">{o._count?.usages ?? 0}</span> },
            {
              header: "Status",
              render: (o) => (o.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Paused</Badge>),
            },
            {
              header: "Actions",
              render: (o) => (
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => toggleActive(o)}>
                    {o.isActive ? "Pause" : "Activate"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(o)} aria-label={`Edit ${o.code}`}>✏️</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(o)} aria-label={`Delete ${o.code}`}>🗑</Button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="New offer" wide>
        <OfferForm onDone={() => { setShowAdd(false); reload(); }} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.code ?? ""}`} wide>
        {editing && <OfferForm offer={editing} onDone={() => { setEditing(null); reload(); }} />}
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteOffer}
        title={`Delete offer ${deleteTarget?.code}?`}
        message="Past usages stay in history, but the code will stop working for new orders."
        confirmLabel="Delete"
        danger
        loading={busy}
      />
    </div>
  );
}
