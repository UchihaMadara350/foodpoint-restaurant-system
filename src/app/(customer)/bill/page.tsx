"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, Badge } from "@/components/ui/Badge";
import { Field, Input } from "@/components/ui/Fields";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { formatINR } from "@/lib/money";
import { get, post, ApiError } from "@/lib/api";
import { useSession } from "@/components/customer/useSession";
import type { BillPreview, PendingPayment } from "@/components/customer/types";

type PayMode = "online" | "cash" | "mixed";

function Totals({ bill }: { bill: BillPreview }) {
  const rows: [string, number][] = [
    ["Subtotal", bill.subtotalPaise],
    ...(bill.discountPaise > 0
      ? [["Discount" + (bill.offerCode ? ` (${bill.offerCode})` : ""), -bill.discountPaise] as [string, number]]
      : []),
    ["Tax", bill.taxPaise],
    ["Service charge", bill.serviceChargePaise],
  ];
  return (
    <dl className="flex flex-col gap-1.5 text-sm">
      {rows.map(([label, v]) => (
        <div key={label} className="flex justify-between">
          <dt className="text-muted">{label}</dt>
          <dd className={`font-semibold ${v < 0 ? "text-success" : ""}`}>
            {v < 0 ? "−" : ""}
            {formatINR(Math.abs(v))}
          </dd>
        </div>
      ))}
      <div className="flex justify-between border-t border-line pt-2 text-base">
        <dt className="font-bold">Total</dt>
        <dd className="font-bold">{formatINR(bill.totalPaise)}</dd>
      </div>
    </dl>
  );
}

export default function BillPage() {
  const router = useRouter();
  const { session, loading: sessionLoading, error: sessionError, reload } = useSession({ pollIntervalMs: 10000 });
  const [bill, setBill] = useState<BillPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [offerCode, setOfferCode] = useState("");
  const [generating, setGenerating] = useState(false);
  const [payMode, setPayMode] = useState<PayMode>("online");
  const [onlineRs, setOnlineRs] = useState("");
  const [cashRs, setCashRs] = useState("");
  const [paying, setPaying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadBill = useCallback(async (silent: boolean) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const d = await get<{ bill: BillPreview | null }>("/api/session/bill");
      setBill(d.bill);
      if (!silent) setError(null);
    } catch (e) {
      // Silent polls keep the last good bill instead of flashing errors.
      if (!silent) {
        setError(e instanceof Error ? e.message : "Could not load your bill.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && session) void loadBill(false);
    if (!sessionLoading && !session) setLoading(false);
  }, [sessionLoading, session, loadBill]);

  // Live bill updates: e.g. an order cancelled by the restaurant updates the
  // totals without a manual refresh.
  useEffect(() => {
    if (sessionLoading || !session) return;
    const tick = () => {
      if (!document.hidden) void loadBill(true);
    };
    const id = setInterval(tick, 10000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [sessionLoading, session, loadBill]);

  const generateBill = async () => {
    setActionError(null);
    const code = offerCode.trim().toUpperCase();
    // Validate first: the final-bill endpoint treats an inapplicable code
    // as a hard error, so check it while we can still show a friendly message.
    if (code) {
      try {
        const v = await post<{ valid: boolean; message?: string }>(
          "/api/offers/validate",
          { code, subtotalPaise: bill?.subtotalPaise ?? 0 },
        );
        if (!v.valid) {
          setActionError(v.message ?? "This offer code can't be applied.");
          return;
        }
      } catch (e) {
        setActionError(
          e instanceof ApiError ? e.message : "Could not validate the offer.",
        );
        return;
      }
    }
    setGenerating(true);
    try {
      const d = await post<{ bill: BillPreview }>("/api/session/bill", {
        offerCode: code || undefined,
      });
      // Re-fetch the preview for line items + frozen totals.
      const full = await get<{ bill: BillPreview }>("/api/session/bill");
      setBill(full.bill ?? d.bill);
    } catch (e) {
      setActionError(
        e instanceof ApiError ? e.message : "Could not generate the bill.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const startPayment = async () => {
    if (!bill?.id) return;
    setActionError(null);

    const total = bill.totalPaise;
    let onlinePaise = 0;
    let cashPaise = 0;
    if (payMode === "online") onlinePaise = total;
    else if (payMode === "cash") cashPaise = total;
    else {
      const o = Math.round((parseFloat(onlineRs) || 0) * 100);
      const c = Math.round((parseFloat(cashRs) || 0) * 100);
      if (o < 0 || c < 0) {
        setActionError("Amounts can't be negative.");
        return;
      }
      if (o + c !== total) {
        setActionError(
          `Online + cash must equal the bill total of ${formatINR(total)} exactly.`,
        );
        return;
      }
      if (o === 0 || c === 0) {
        setActionError("For a mixed payment, split the bill between both methods.");
        return;
      }
      onlinePaise = o;
      cashPaise = c;
    }

    setPaying(true);
    try {
      const res = await post<{
        payment: { id: string; reference: string; status: string };
        razorpay?: { orderId: string; amountPaise: number; currency: string; keyId: string };
        deduped?: boolean;
      }>("/api/payments/init", {
        idempotencyKey: crypto.randomUUID(),
        method:
          payMode === "online" ? "ONLINE" : payMode === "cash" ? "CASH" : "MIXED",
        billId: bill.id,
        onlinePaise,
        cashPaise,
      });

      const pending: PendingPayment = {
        paymentId: res.payment.id,
        kind: "bill",
        billId: bill.id,
        billNumber: bill.billNumber ?? undefined,
        totalPaise: total,
        onlinePaise,
        cashPaise,
        razorpay: res.razorpay,
      };
      try {
        sessionStorage.setItem("fp_pay", JSON.stringify(pending));
      } catch { /* ignore */ }

      if (onlinePaise > 0) {
        router.push("/pay");
      } else {
        router.push(
          `/confirmation?type=bill&mode=cash&ref=${res.payment.reference}`,
        );
      }
    } catch (e) {
      setActionError(
        e instanceof ApiError ? e.message : "Could not start payment.",
      );
    } finally {
      setPaying(false);
    }
  };

  if (sessionLoading || loading) return <LoadingState label="Loading your bill…" />;
  if (sessionError) return <ErrorState hint={sessionError} onRetry={reload} />;
  if (!session) {
    return (
      <EmptyState
        title="No active bill"
        hint="There's no table session on this device. Scan your table's QR code to see your bill."
        action={
          <Link href="/">
            <Button>Back to home</Button>
          </Link>
        }
      />
    );
  }
  if (error) return <ErrorState hint={error} onRetry={() => loadBill(false)} />;
  if (!bill) {
    return (
      <EmptyState
        title="Nothing to bill yet"
        hint="Order something delicious first — your bill appears here."
        action={
          <Link href="/menu">
            <Button>Browse menu</Button>
          </Link>
        }
      />
    );
  }

  const frozen = bill.status !== "OPEN" && bill.id;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {frozen ? `Bill ${bill.billNumber}` : "Your bill"}
          </h1>
          <p className="text-sm text-muted">Table {session.tableNumber}</p>
        </div>
        <StatusBadge status={bill.status} />
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-[15px] font-bold">Items</h2>
        <div className="flex flex-col gap-4">
          {bill.orders.map((o) => (
            <div key={o.orderNumber}>
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                {o.orderNumber}
                {o.type === "TAKEAWAY" && <Badge tone="info">Takeaway</Badge>}
              </p>
              <ul className="flex flex-col gap-1">
                {o.items.map((it, idx) => (
                  <li key={idx} className="flex justify-between text-sm">
                    <span className="text-muted">
                      {it.quantity} × {it.name}
                      {it.addOns.length > 0 && (
                        <span className="text-xs">
                          {" "}
                          (+{it.addOns.map((a) => a.name).join(", ")})
                        </span>
                      )}
                    </span>
                    <span className="font-semibold">
                      {formatINR(it.lineTotalPaise)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <Totals bill={bill} />
        </div>
      </Card>

      {!frozen ? (
        <Card className="p-5">
          <h2 className="text-[15px] font-bold">Almost done</h2>
          <p className="mt-1 text-sm text-muted">
            Add an offer code if you have one, then generate your final bill.
          </p>
          <div className="mt-3">
            <Field label="Offer code" htmlFor="bill-offer">
              <Input
                id="bill-offer"
                value={offerCode}
                onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                placeholder="Optional"
                className="uppercase"
              />
            </Field>
          </div>
          {actionError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {actionError}
            </p>
          )}
          <Button
            size="lg"
            className="mt-4 w-full"
            loading={generating}
            onClick={generateBill}
          >
            Generate final bill · {formatINR(bill.totalPaise)}
          </Button>
        </Card>
      ) : (
        <Card className="p-5">
          <h2 className="text-[15px] font-bold">How would you like to pay?</h2>
          <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Payment method">
            {(
              [
                { v: "online", label: "💳 Online" },
                { v: "cash", label: "💵 Cash" },
                { v: "mixed", label: "🔀 Mixed" },
              ] as const
            ).map((o) => (
              <button
                key={o.v}
                type="button"
                role="radio"
                aria-checked={payMode === o.v}
                onClick={() => {
                  setPayMode(o.v);
                  setActionError(null);
                }}
                className={`rounded-[10px] border px-3 py-3 text-sm font-semibold transition-all ${
                  payMode === o.v
                    ? "border-primary bg-primary-soft text-primary-deep"
                    : "border-line bg-card text-muted"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {payMode === "mixed" && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="Online (₹)" htmlFor="mix-online" required>
                <Input
                  id="mix-online"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={onlineRs}
                  onChange={(e) => setOnlineRs(e.target.value)}
                />
              </Field>
              <Field label="Cash (₹)" htmlFor="mix-cash" required>
                <Input
                  id="mix-cash"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={cashRs}
                  onChange={(e) => setCashRs(e.target.value)}
                />
              </Field>
              <p className="col-span-2 text-xs text-muted">
                Both amounts must add up to exactly {formatINR(bill.totalPaise)}.
              </p>
            </div>
          )}
          {payMode === "cash" && (
            <p className="mt-3 text-sm text-muted">
              Pay {formatINR(bill.totalPaise)} at the counter. The staff will
              confirm it on their screen.
            </p>
          )}

          {actionError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {actionError}
            </p>
          )}
          <Button
            size="lg"
            className="mt-4 w-full"
            loading={paying}
            onClick={startPayment}
          >
            {payMode === "online"
              ? `Pay ${formatINR(bill.totalPaise)} online`
              : payMode === "cash"
                ? "I'll pay cash at the counter"
                : `Continue · ${formatINR(bill.totalPaise)}`}
          </Button>
          <p className="mt-2 text-center text-xs text-muted">
            Payments are verified securely. Never share OTPs with anyone.
          </p>
        </Card>
      )}
    </div>
  );
}
