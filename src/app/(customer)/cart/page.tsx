"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FoodImage, QuantityStepper } from "@/components/ui/Controls";
import { Field, Input } from "@/components/ui/Fields";
import { LoadingState, EmptyState, ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { formatINR } from "@/lib/money";
import { post, ApiError } from "@/lib/api";
import { useMenu } from "@/components/customer/MenuProvider";
import { useCart, type CartLine } from "@/components/customer/CartProvider";
import { useCustomerMode } from "@/components/customer/CustomerShell";
import { useSession } from "@/components/customer/useSession";
import type { PlacedOrder, PendingPayment } from "@/components/customer/types";

function LineRow({ line }: { line: CartLine }) {
  const { items, loading } = useMenu();
  const { updateLine, removeLine } = useCart();
  const item = items.find((i) => i.id === line.menuItemId);
  const addonNames = (line.addOns ?? [])
    .map((a) => {
      const def = item?.addOns.find((x) => x.id === a.addOnId);
      return def ? `${def.name} ×${a.quantity}` : null;
    })
    .filter(Boolean);

  return (
    <Card className="flex gap-3 p-3">
      {loading || !item ? (
        <div className="size-20 shrink-0 animate-pulse rounded-[10px] bg-black/5" />
      ) : (
        <FoodImage src={item.imageUrl} alt={item.name} className="size-20 shrink-0 rounded-[10px]" />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[15px] font-bold leading-snug">
            {item?.name ?? "…"}
          </p>
          <button
            onClick={() => removeLine(line.key)}
            aria-label={`Remove ${item?.name ?? "item"}`}
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
          >
            🗑
          </button>
        </div>
        {addonNames.length > 0 && (
          <p className="mt-0.5 text-xs text-muted">+ {addonNames.join(", ")}</p>
        )}
        {line.note && (
          <p className="mt-0.5 text-xs italic text-muted">“{line.note}”</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <QuantityStepper
            small
            value={line.quantity}
            onChange={(v) => updateLine(line.key, { quantity: v })}
            min={1}
          />
          <span className="text-sm font-bold">
            {item
              ? formatINR(
                  (item.pricePaise +
                    (line.addOns ?? []).reduce(
                      (s, a) =>
                        s +
                        (item.addOns.find((x) => x.id === a.addOnId)?.pricePaise ?? 0) *
                          a.quantity,
                      0,
                    )) *
                    line.quantity,
                )
              : "…"}
          </span>
        </div>
      </div>
    </Card>
  );
}

export default function CartPage() {
  const router = useRouter();
  const toast = useToast();
  const { mode } = useCustomerMode();
  const { lines, clear, count } = useCart();
  const { items, loading: menuLoading } = useMenu();
  const { session, loading: sessionLoading } = useSession({ pollIntervalMs: 10000 });

  // Seated with an active table session: a takeaway order folds into the
  // table's single bill (paid at the end) instead of a separate checkout.
  const sessionActive = session?.status === "ACTIVE";

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [offerCode, setOfferCode] = useState("");
  const [payMode, setPayMode] = useState<"online" | "cash">("online");
  const [placing, setPlacing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const subtotal = useMemo(() => {
    return lines.reduce((sum, l) => {
      const item = items.find((i) => i.id === l.menuItemId);
      if (!item) return sum;
      const addons = (l.addOns ?? []).reduce(
        (s, a) =>
          s +
          (item.addOns.find((x) => x.id === a.addOnId)?.pricePaise ?? 0) *
            a.quantity,
        0,
      );
      return sum + (item.pricePaise + addons) * l.quantity;
    }, 0);
  }, [lines, items]);

  const placeOrder = async () => {
    setFormError(null);
    if (lines.length === 0) return;

    if (mode === "dinein" && !session) {
      setFormError("No active table session. Scan your table's QR code first.");
      return;
    }
    if (mode === "takeaway" && !sessionActive) {
      if (name.trim().length < 2) {
        setFormError("Please enter your name for the takeaway order.");
        return;
      }
      if (!/^[+\d][\d\s-]{6,19}$/.test(phone.trim())) {
        setFormError("Please enter a valid phone number.");
        return;
      }
    }

    setPlacing(true);
    let placed: PlacedOrder | null = null;
    try {
      // Validate the offer code first: the order endpoint treats an
      // inapplicable code as a hard error, so check it up front.
      // (Session-attached takeaway orders apply offers on the final bill.)
      const code = offerCode.trim().toUpperCase();
      if (mode === "takeaway" && !sessionActive && code) {
        const v = await post<{ valid: boolean; message?: string }>(
          "/api/offers/validate",
          { code, subtotalPaise: subtotal },
        );
        if (!v.valid) {
          setFormError(
            (v.message ?? "This offer code can't be applied.") +
              " Remove it or fix the code to continue.",
          );
          setPlacing(false);
          return;
        }
      }

      const order = await post<{ order: PlacedOrder; attachedToSession?: boolean }>(
        "/api/orders",
        {
          idempotencyKey: crypto.randomUUID(),
          mode,
          items: lines.map((l) => ({
            menuItemId: l.menuItemId,
            quantity: l.quantity,
            note: l.note,
            addOns: l.addOns,
          })),
          ...(mode === "takeaway" && !sessionActive
            ? {
                customerName: name.trim(),
                customerPhone: phone.trim(),
                offerCode: offerCode.trim().toUpperCase() || undefined,
              }
            : {}),
        },
      );

      placed = order.order;
      clear();

      // Takeaway folded into the table's bill — no separate checkout.
      if (order.attachedToSession) {
        toast("success", `Takeaway order ${placed.orderNumber} added to your table bill.`);
        router.push("/session");
        return;
      }

      if (mode === "dinein") {
        toast("success", `Order ${placed.orderNumber} placed!`);
        router.push("/session");
        return;
      }

      // Takeaway: pay now (online) or at pickup (cash).
      // If Razorpay isn't configured (503), fall through to the catch below
      // which routes to /pay's graceful "not configured" view instead of
      // implying the order failed.
      const payment = await post<{
        payment: { id: string; reference: string; status: string };
        razorpay?: { orderId: string; amountPaise: number; currency: string; keyId: string; testMode: boolean };
      }>("/api/payments/init", {
        idempotencyKey: crypto.randomUUID(),
        method: payMode === "online" ? "ONLINE" : "CASH",
        orderId: placed.id,
        onlinePaise: payMode === "online" ? placed.totalPaise : 0,
        cashPaise: payMode === "cash" ? placed.totalPaise : 0,
      });

      try {
        sessionStorage.setItem("fp_last_order", JSON.stringify(placed));
      } catch { /* ignore */ }

      if (payMode === "online" && payment.razorpay) {
        const pending: PendingPayment = {
          paymentId: payment.payment.id,
          kind: "takeaway",
          orderId: placed.id,
          orderNumber: placed.orderNumber,
          totalPaise: placed.totalPaise,
          onlinePaise: placed.totalPaise,
          cashPaise: 0,
          razorpay: payment.razorpay,
        };
        try {
          sessionStorage.setItem("fp_pay", JSON.stringify(pending));
        } catch { /* ignore */ }
        router.push("/pay");
      } else {
        router.push(`/confirmation?type=takeaway&mode=cash&ref=${payment.payment.reference}`);
      }
    } catch (e) {
      // Razorpay not configured: the takeaway order was still placed.
      // Route to /pay's graceful "not configured" view so the customer can
      // choose cash at pickup instead of seeing a scary failure.
      if (e instanceof ApiError && e.status === 503 && payMode === "online" && placed) {
        try {
          sessionStorage.setItem(
            "fp_pay",
            JSON.stringify({
              kind: "takeaway",
              orderNumber: placed.orderNumber,
              totalPaise: placed.totalPaise,
              onlinePaise: placed.totalPaise,
              cashPaise: 0,
            } satisfies PendingPayment),
          );
        } catch { /* ignore */ }
        clear();
        router.push("/pay");
        return;
      }
      setFormError(
        e instanceof ApiError ? e.message : "Could not place the order. Try again.",
      );
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold tracking-tight">Your cart</h1>

      {menuLoading ? (
        <LoadingState label="Loading cart…" />
      ) : lines.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          hint={
            mode === "dinein"
              ? "Add dishes from the menu — they'll go to your table's tab."
              : "Add dishes from the menu for pickup."
          }
          action={
            <Link href="/menu">
              <Button>Browse menu</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {lines.map((l) => (
              <LineRow key={l.key} line={l} />
            ))}
          </div>

          <Card className="p-5">
            {mode === "dinein" ? (
              sessionLoading ? (
                <LoadingState label="Checking your table…" />
              ) : !session ? (
                <ErrorState
                  title="No table session"
                  hint="Scan the QR code on your table to order for dine-in."
                />
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted">Ordering for</p>
                    <p className="text-lg font-bold">Table {session.tableNumber}</p>
                  </div>
                  <Link
                    href="/session"
                    className="text-sm font-semibold text-primary-deep hover:underline"
                  >
                    View session →
                  </Link>
                </div>
              )
            ) : sessionActive ? (
              <div className="rounded-[14px] bg-primary-soft p-4">
                <p className="text-sm font-bold text-primary-deep">
                  Goes on your table bill
                </p>
                <p className="mt-1 text-sm text-muted">
                  You&apos;re seated at Table {session!.tableNumber} — this
                  takeaway order will be added to your table&apos;s single
                  bill. Pay once at the end, and you can apply an offer code
                  on the final bill.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" htmlFor="tw-name" required>
                    <Input
                      id="tw-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. rishi Sharma"
                      autoComplete="name"
                    />
                  </Field>
                  <Field label="Phone" htmlFor="tw-phone" required>
                    <Input
                      id="tw-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 98765 43210"
                      inputMode="tel"
                      autoComplete="tel"
                    />
                  </Field>
                </div>
                <Field
                  label="Offer code"
                  htmlFor="tw-offer"
                  hint="Applied at checkout if valid."
                >
                  <Input
                    id="tw-offer"
                    value={offerCode}
                    onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WELCOME10"
                    className="uppercase"
                  />
                </Field>
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">
                    Payment <span className="text-danger" aria-hidden>*</span>
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { v: "online", label: "💳 Pay online now" },
                        { v: "cash", label: "💵 Pay at pickup" },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.v}
                        type="button"
                        onClick={() => setPayMode(o.v)}
                        aria-pressed={payMode === o.v}
                        className={`rounded-[10px] border px-4 py-3 text-sm font-semibold transition-all ${
                          payMode === o.v
                            ? "border-primary bg-primary-soft text-primary-deep"
                            : "border-line bg-card text-muted"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}

            <div className="mt-4 border-t border-line pt-4">
              <div className="flex items-center justify-between text-[15px]">
                <span className="text-muted">
                  Subtotal ({count} item{count === 1 ? "" : "s"})
                </span>
                <span className="font-bold">{formatINR(subtotal)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Taxes
                {mode === "takeaway" && !sessionActive
                  ? " and any offer discount are"
                  : " are"}{" "}
                calculated securely at checkout.
              </p>
              {formError && (
                <p role="alert" className="mt-3 text-sm font-medium text-danger">
                  {formError}
                </p>
              )}
              <Button
                size="lg"
                className="mt-4 w-full"
                loading={placing}
                disabled={mode === "dinein" && !sessionLoading && !session}
                onClick={placeOrder}
              >
                {mode === "dinein"
                  ? "Place order · pay at the end"
                  : sessionActive
                    ? "Add to table bill"
                    : payMode === "online"
                      ? "Place order & pay online"
                      : "Place order · pay at pickup"}
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
