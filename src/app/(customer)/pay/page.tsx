"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { formatINR } from "@/lib/money";
import { post, ApiError } from "@/lib/api";
import type { PendingPayment } from "@/components/customer/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Phase =
  | "loading"
  | "ready"
  | "opening"
  | "verifying"
  | "failed"
  | "not-configured"
  | "missing";

export default function PayPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [pending, setPending] = useState<PendingPayment | null>(null);
  const [error, setError] = useState<string>("");
  const openedRef = useRef(false);

  // Restore the in-flight payment created on the bill/cart page.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("fp_pay");
      if (!raw) {
        setPhase("missing");
        return;
      }
      const p = JSON.parse(raw) as PendingPayment;
      if (!p.razorpay || p.onlinePaise <= 0) {
        // Payment setup never completed (e.g. online payments aren't
        // configured, so init was rejected before a payment existed).
        if (!p.razorpay && p.onlinePaise > 0 && !p.paymentId) {
          setPending(p);
          setPhase("not-configured");
          return;
        }
        setPhase("missing");
        return;
      }
      setPending(p);
    } catch {
      setPhase("missing");
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setPhase("ready");
    script.onerror = () =>
      setPhase("failed");
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const openCheckout = () => {
    if (!pending?.razorpay || !pending.paymentId || !window.Razorpay) return;
    if (openedRef.current) return;
    openedRef.current = true;
    setPhase("opening");

    const rzp = new window.Razorpay({
      key: pending.razorpay.keyId,
      amount: pending.razorpay.amountPaise,
      currency: pending.razorpay.currency,
      name: "FoodPoint",
      description:
        pending.kind === "bill"
          ? `Bill ${pending.billNumber ?? ""}`
          : `Order ${pending.orderNumber ?? ""}`,
      order_id: pending.razorpay.orderId,
      theme: { color: "#F59A2F" },
      modal: {
        ondismiss: () => {
          openedRef.current = false;
          setPhase("ready");
        },
      },
      handler: async (resp: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        setPhase("verifying");
        try {
          const v = await post<{
            verified: boolean;
            fullySettled?: boolean;
          }>("/api/payments/verify", {
            paymentId: pending.paymentId,
            razorpayOrderId: resp.razorpay_order_id,
            razorpayPaymentId: resp.razorpay_payment_id,
            razorpaySignature: resp.razorpay_signature,
          });
          try {
            sessionStorage.removeItem("fp_pay");
          } catch { /* ignore */ }
          const partial = v.fullySettled === false ? "&partial=1" : "";
          router.push(
            `/confirmation?type=${pending.kind}&ref=${pending.paymentId}${partial}`,
          );
        } catch (e) {
          openedRef.current = false;
          setPhase("failed");
          setError(
            e instanceof ApiError
              ? e.message
              : "Payment verification failed. If money was debited, it will be refunded — please contact staff.",
          );
        }
      },
    });
    rzp.open();
  };

  if (phase === "loading") return <LoadingState label="Preparing secure payment…" />;

  if (phase === "missing") {
    return (
      <ErrorState
        title="No payment to process"
        hint="Your payment session expired or was already completed. Please start again from your bill."
        onRetry={() => router.push("/bill")}
      />
    );
  }

  if (phase === "not-configured") {
    const isTakeaway = pending?.kind === "takeaway";
    return (
      <Card className="p-6 text-center">
        <p className="text-lg font-bold">Online payments aren't available right now</p>
        <p className="mt-2 text-sm text-muted">
          {isTakeaway
            ? `Your order ${pending?.orderNumber ?? ""} is placed — please pay ${formatINR(
                pending?.totalPaise ?? 0,
              )} in cash when you pick it up.`
            : "Please pay at the counter — go back and choose the cash option."}
        </p>
        {isTakeaway ? (
          <Link
            href={`/confirmation?type=takeaway&mode=cash_at_pickup&ref=${encodeURIComponent(
              pending?.orderNumber ?? "",
            )}`}
            className="mt-4 inline-block"
          >
            <Button>View order confirmation</Button>
          </Link>
        ) : (
          <Link href="/bill" className="mt-4 inline-block">
            <Button variant="secondary">Back to bill</Button>
          </Link>
        )}
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-6 text-center">
        <p className="text-sm text-muted">
          {pending?.kind === "bill" ? "Bill" : "Order"}{" "}
          {pending?.billNumber ?? pending?.orderNumber}
        </p>
        <p className="mt-1 font-display text-4xl font-bold">
          {formatINR(pending?.onlinePaise ?? 0)}
        </p>
        {pending && pending.cashPaise > 0 && (
          <p className="mt-2 text-sm text-muted">
            + {formatINR(pending.cashPaise)} to be paid in cash at the counter.
          </p>
        )}
        {pending?.razorpay?.testMode && (
          <p className="mx-auto mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-800">
            Test mode — no real money will be charged
          </p>
        )}

        {phase === "failed" && (
          <p role="alert" className="mx-auto mt-4 max-w-sm text-sm font-medium text-danger">
            {error || "The payment window couldn't be opened. Check your connection and try again."}
          </p>
        )}

        <div className="mx-auto mt-6 max-w-xs">
          {(phase === "ready" || phase === "failed") && (
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                // Detect the "not configured" case early for a graceful message.
                if (!pending?.razorpay?.keyId) {
                  setPhase("not-configured");
                  return;
                }
                openCheckout();
              }}
            >
              Pay securely with Razorpay
            </Button>
          )}
          {(phase === "opening" || phase === "verifying") && (
            <LoadingState
              label={
                phase === "verifying"
                  ? "Verifying your payment…"
                  : "Opening secure checkout…"
              }
            />
          )}
        </div>
        <p className="mt-4 text-xs text-muted">
          Secured by Razorpay · UPI, cards & netbanking accepted
        </p>
      </Card>
      <Link href="/bill" className="mx-auto text-sm font-semibold text-primary-deep hover:underline">
        ← Back to bill
      </Link>
    </div>
  );
}
