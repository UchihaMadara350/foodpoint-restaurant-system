"use client";
import { FormEvent, useEffect, useState } from "react";
import { get, patch } from "@/lib/api";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Admin";
import { Field, Input, Textarea } from "@/components/ui/Fields";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate } from "@/components/admin/hooks";

interface Settings {
  name: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  logoUrl: string;
  currency: string;
  taxBps: number;
  serviceChargeBps: number;
  openTime: string;
  closeTime: string;
  bookingSlotMinutes: number;
  bookingMaxGuests: number;
  bookingAdvanceDays: number;
}

export default function SettingsPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAdminQuery<{ settings: Settings | null }>(() =>
    get("/api/admin/settings"),
  );

  const [form, setForm] = useState<Settings | null>(null);
  const [taxPct, setTaxPct] = useState("");
  const [chargePct, setChargePct] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) {
      setForm({ ...data.settings });
      setTaxPct(String(data.settings.taxBps / 100));
      setChargePct(String(data.settings.serviceChargeBps / 100));
    }
  }, [data]);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const taxBps = Math.round(Number(taxPct) * 100);
    const serviceChargeBps = Math.round(Number(chargePct) * 100);
    if (!form.name.trim() || form.name.trim().length < 2) return setFormError("Restaurant name must be at least 2 characters.");
    if (!Number.isFinite(taxBps) || taxBps < 0 || taxBps > 5000) return setFormError("Tax must be between 0 and 50%.");
    if (!Number.isFinite(serviceChargeBps) || serviceChargeBps < 0 || serviceChargeBps > 5000)
      return setFormError("Service charge must be between 0 and 50%.");
    if (!/^\d{2}:\d{2}$/.test(form.openTime) || !/^\d{2}:\d{2}$/.test(form.closeTime))
      return setFormError("Opening hours must be in HH:MM format.");
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return setFormError("Enter a valid email address.");

    setSaving(true);
    setFormError(null);
    const res = await mutate(() =>
      patch("/api/admin/settings", {
        name: form.name.trim(),
        tagline: form.tagline,
        phone: form.phone,
        email: form.email,
        address: form.address,
        logoUrl: form.logoUrl,
        taxBps,
        serviceChargeBps,
        openTime: form.openTime,
        closeTime: form.closeTime,
        bookingSlotMinutes: Number(form.bookingSlotMinutes),
        bookingMaxGuests: Number(form.bookingMaxGuests),
        bookingAdvanceDays: Number(form.bookingAdvanceDays),
      }),
    );
    setSaving(false);
    if (!res.ok) return setFormError(res.message);
    toast("success", "Settings saved.");
    reload();
  }

  if (loading || !form) {
    if (error) return <ErrorState hint={error} onRetry={reload} />;
    return <LoadingState label="Loading settings…" />;
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="Settings" subtitle="Restaurant profile, taxes and booking rules" />
      <form onSubmit={onSubmit}>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Restaurant</CardTitle></CardHeader>
            <CardBody className="flex flex-col gap-4">
              <Field label="Name" htmlFor="s-name" required>
                <Input id="s-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field label="Tagline" htmlFor="s-tag">
                <Input id="s-tag" value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Phone" htmlFor="s-phone">
                  <Input id="s-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </Field>
                <Field label="Email" htmlFor="s-email">
                  <Input id="s-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                </Field>
              </div>
              <Field label="Address" htmlFor="s-addr">
                <Textarea id="s-addr" value={form.address} onChange={(e) => set("address", e.target.value)} />
              </Field>
              <Field label="Logo URL" htmlFor="s-logo" hint="Optional.">
                <Input id="s-logo" type="url" value={form.logoUrl ?? ""} onChange={(e) => set("logoUrl", e.target.value)} placeholder="https://…" />
              </Field>
              <Field label="Currency" htmlFor="s-cur" hint="Fixed for this restaurant.">
                <Input id="s-cur" value={form.currency} disabled readOnly />
              </Field>
            </CardBody>
          </Card>

          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader><CardTitle>Billing</CardTitle></CardHeader>
              <CardBody className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tax (%)" htmlFor="s-tax" hint="Applied to every bill.">
                    <Input id="s-tax" type="number" min="0" max="50" step="0.25" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} />
                  </Field>
                  <Field label="Service charge (%)" htmlFor="s-charge" hint="Applied to every bill.">
                    <Input id="s-charge" type="number" min="0" max="50" step="0.25" value={chargePct} onChange={(e) => setChargePct(e.target.value)} />
                  </Field>
                </div>
                <p className="rounded-[10px] bg-warning-soft px-4 py-3 text-sm text-warning">
                  Tax and service charge apply to future bills only — existing bills and orders are never recalculated.
                </p>
              </CardBody>
            </Card>
            <Card>
              <CardHeader><CardTitle>Hours & booking</CardTitle></CardHeader>
              <CardBody className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Opens at" htmlFor="s-open">
                    <Input id="s-open" type="time" value={form.openTime} onChange={(e) => set("openTime", e.target.value)} />
                  </Field>
                  <Field label="Closes at" htmlFor="s-close">
                    <Input id="s-close" type="time" value={form.closeTime} onChange={(e) => set("closeTime", e.target.value)} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Slot (min)" htmlFor="s-slot">
                    <Input id="s-slot" type="number" min={15} max={240} value={form.bookingSlotMinutes} onChange={(e) => set("bookingSlotMinutes", Number(e.target.value))} />
                  </Field>
                  <Field label="Max guests" htmlFor="s-guests">
                    <Input id="s-guests" type="number" min={1} max={200} value={form.bookingMaxGuests} onChange={(e) => set("bookingMaxGuests", Number(e.target.value))} />
                  </Field>
                  <Field label="Advance (days)" htmlFor="s-adv">
                    <Input id="s-adv" type="number" min={1} max={90} value={form.bookingAdvanceDays} onChange={(e) => set("bookingAdvanceDays", Number(e.target.value))} />
                  </Field>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>

        {formError && (
          <p role="alert" className="mt-4 rounded-[10px] bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {formError}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => reload()}>
            Discard changes
          </Button>
          <Button type="submit" loading={saving}>
            Save settings
          </Button>
        </div>
      </form>
    </div>
  );
}
