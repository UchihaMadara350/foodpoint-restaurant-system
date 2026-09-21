"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { formatINR } from "@/lib/money";
import { get, ApiError } from "@/lib/api";
import type { PlacedOrder } from "@/components/customer/types";

function SuccessMark() {
  return (
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-success-soft text-3xl">
      ✓
    </span>
  );
}

function PendingMark() {
  return (
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-warning-soft text-3xl">
      ⏳
    </span>
  );
}

function ConfirmationInner() {
  const params = useSearchParams();
  const type = params.get("type") ?? "dinein";
  const cashMode = params.get("mode") === "cash";
  const ref = params.get("ref") ?? "";
  const partial = params.get("partial") === "1";

  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [billPaid, setBillPaid] = useState<boolean | null>(
    type === "bill" && !cashMode && !partial ? true : null,
  );
  const [pollError, setPollError] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("fp_last_order");
      if (raw) setOrder(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  // Cash bill: poll until the staff confirms the cash payment.
  useEffect(() => {
    if (type !== "bill" || !cashMode) return;
    let alive = true;
    let failures = 0;
    const tick = async () => {
      try {
        const d = await get<{ bill: { status: string } | null }>("/api/session/bill");
        if (!alive) return;
        failures = 0;
        if (d.bill?.status === "PAID") setBillPaid(true);
      } catch (e) {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 401) {
          // Session cookie cleared server-side after settlement.
          if (billPaid === false || billPaid === null) setBillPaid(true);
          return;
        }
        failures += 1;
        if (failures >= 3) setPollError(true);
      }
    };
    setBillPaid(false);
    void tick();
    const id = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [type, cashMode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (type === "dinein") {
    return (
      <Card className="p-6 text-center">
        <SuccessMark />
        <h1 className="mt-4 font-display text-2xl font-bold">Order placed!</h1>
        <p className="mt-2 text-sm text-muted">
          {order ? (
            <>
              Order <span className="font-bold text-ink">{order.orderNumber}</span> is
              with the kitchen. It'll be added to your table's tab — you pay
              once at the end.
            </>
          ) : (
            "Your order is with the kitchen and added to your table's tab."
          )}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/session">
            <Button className="w-full">Back to your table →</Button>
          </Link>
          <Link href="/menu">
            <Button variant="secondary" className="w-full">Order more</Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (type === "takeaway") {
    return (
      <Card className="p-6 text-center">
        {cashMode ? <PendingMark /> : <SuccessMark />}
        <h1 className="mt-4 font-display text-2xl font-bold">
          {cashMode ? "Order confirmed!" : "Payment successful!"}
        </h1>
        <div className="mx-auto mt-4 max-w-xs text-left">
          <dl className="flex flex-col gap-1.5 text-sm">
            {order && (
              <>
                <div className="flex justify-between">
                  <dt className="text-muted">Order</dt>
                  <dd className="font-bold">{order.orderNumber}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Items</dt>
                  <dd className="font-semibold">
                    {order.items.reduce((s, i) => s + i.quantity, 0)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Total</dt>
                  <dd className="font-bold">{formatINR(order.totalPaise)}</dd>
                </div>
              </>
            )}
            {ref && (
              <div className="flex justify-between">
                <dt className="text-muted">Reference</dt>
                <dd className="font-mono text-xs font-semibold">{ref}</dd>
              </div>
            )}
          </dl>
        </div>
        <p className="mx-auto mt-4 max-w-xs text-sm text-muted">
          {cashMode ? (
            <>
              Please pay at the counter when you pick up your order. Show the
              reference above.
            </>
          ) : (
            "We'll start preparing right away. Show your order number at pickup."
          )}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/menu">
            <Button className="w-full">Back to menu</Button>
          </Link>
          <Link href="/">
            <Button variant="secondary" className="w-full">Home</Button>
          </Link>
        </div>
      </Card>
    );
  }

  // type === "bill"
  if (cashMode && billPaid === false) {
    return (
      <Card className="p-6 text-center">
        <PendingMark />
        <h1 className="mt-4 font-display text-2xl font-bold">
          Please pay at the counter
        </h1>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
          Show this reference to the staff. This screen updates automatically
          once they confirm your payment.
        </p>
        {ref && (
          <p className="mx-auto mt-4 max-w-xs rounded-[10px] bg-cream px-4 py-3 font-mono text-sm font-bold">
            {ref}
          </p>
        )}
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
          <span className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
          Waiting for confirmation…
        </div>
        {pollError && (
          <p className="mt-2 text-xs text-muted">
            Having trouble connecting — your payment is still safe with the
            staff.
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card className="p-6 text-center">
      <SuccessMark />
      <h1 className="mt-4 font-display text-2xl font-bold">
        {partial ? "Online payment received!" : "Payment successful!"}
      </h1>
      <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
        {partial ? (
          <>
            Your online payment went through. Please pay the remaining amount
            in <span className="font-semibold text-ink">cash at the counter</span> —
            the staff will confirm it.
          </>
        ) : (
          "Thank you for dining with us! Your bill is fully settled."
        )}
      </p>
      {ref && (
        <p className="mx-auto mt-4 max-w-xs text-xs text-muted">
          Reference <span className="font-mono font-semibold text-ink">{ref}</span>
        </p>
      )}
      <div className="mt-6">
        <Link href="/">
          <Button className="w-full">Back to home</Button>
        </Link>
      </div>
    </Card>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading…" />}>
      <ConfirmationInner />
    </Suspense>
  );
}

export function ConfirmationError() {
  return <ErrorState title="Something went wrong" />;
}
