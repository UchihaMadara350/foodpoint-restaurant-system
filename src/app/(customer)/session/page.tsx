"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, Badge } from "@/components/ui/Badge";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";
import { formatINR } from "@/lib/money";
import { get, post, ApiError } from "@/lib/api";
import { useSession } from "@/components/customer/useSession";
import { useCustomerMode } from "@/components/customer/CustomerShell";
import type { BillPreview } from "@/components/customer/types";

export default function SessionPage() {
  const router = useRouter();
  const { session, loading, error, reload } = useSession({ pollIntervalMs: 10000 });
  const { setMode } = useCustomerMode();
  const [preview, setPreview] = useState<BillPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [scanInfo, setScanInfo] = useState(false);
  // Session polls refresh the `session` object identity each tick; refetch
  // the bill preview along with it, silently after the first load.
  const previewLoaded = useRef(false);

  useEffect(() => {
    if (!session || session.orders.length === 0) return;
    const silent = previewLoaded.current;
    if (!silent) setPreviewLoading(true);
    get<{ bill: BillPreview | null }>("/api/session/bill")
      .then((d) => setPreview(d.bill))
      .catch(() => {
        if (!silent) setPreview(null);
      })
      .finally(() => {
        previewLoaded.current = true;
        if (!silent) setPreviewLoading(false);
      });
  }, [session]);

  const requestBill = async () => {
    setRequestError(null);
    setRequesting(true);
    try {
      await post("/api/session/bill", {});
      router.push("/bill");
    } catch (e) {
      setRequestError(
        e instanceof ApiError ? e.message : "Could not request the bill.",
      );
    } finally {
      setRequesting(false);
    }
  };

  if (loading) return <LoadingState label="Loading your table…" />;
  if (error) return <ErrorState hint={error} onRetry={reload} />;

  if (!session) {
    return (
      <div>
        <EmptyState
          title="No active table session"
          hint="You're not connected to a table right now. Scan the QR code on your table with your phone camera to start ordering — or browse the menu for takeaway."
          icon={
            <span className="mb-1 grid size-14 place-items-center rounded-full bg-primary-soft text-2xl">
              🪑
            </span>
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setScanInfo(true)}>How to scan</Button>
              <Link href="/menu">
                <Button variant="secondary">Browse menu</Button>
              </Link>
            </div>
          }
        />
        <Modal open={scanInfo} onClose={() => setScanInfo(false)} title="Scan your table's QR">
          <p className="text-[15px] leading-relaxed text-muted">
            Open your phone's camera and point it at the QR code on your table.
            Tap the link that appears — your table session starts automatically.
          </p>
          <div className="mt-5 text-right">
            <Button onClick={() => setScanInfo(false)}>Got it</Button>
          </div>
        </Modal>
      </div>
    );
  }

  const billRequested =
    session.bill != null && session.bill.status !== "OPEN";

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted">You're dining at</p>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Table {session.tableNumber}
            </h1>
          </div>
          <StatusBadge status={session.status} />
        </div>
        <p className="mt-2 text-xs text-muted">
          One device per table — your session stays active until the full bill
          is paid.
        </p>
      </Card>

      <section aria-label="Your orders">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight">
            Your orders
          </h2>
          {!billRequested && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setMode("dinein");
                router.push("/menu");
              }}
            >
              + Add items
            </Button>
          )}
        </div>
        {session.orders.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-sm text-muted">
              Nothing ordered yet. Add something delicious to get started.
            </p>
            <Button
              className="mt-3"
              onClick={() => {
                setMode("dinein");
                router.push("/menu");
              }}
            >
              Browse menu
            </Button>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {session.orders.map((o) => (
              <Card key={o.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold">{o.orderNumber}</p>
                    {o.type === "TAKEAWAY" && <Badge tone="info">Takeaway</Badge>}
                  </div>
                  <StatusBadge status={o.status} />
                </div>
                <ul className="mt-2 flex flex-col gap-1">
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
                <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm">
                  <span className="font-semibold">Order total</span>
                  <span className="font-bold">{formatINR(o.totalPaise)}</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {session.orders.length > 0 && (
        <Card className="p-5">
          <h2 className="text-[15px] font-bold">Running total</h2>
          {previewLoading ? (
            <LoadingState label="Calculating…" />
          ) : preview ? (
            <dl className="mt-2 flex flex-col gap-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-semibold">{formatINR(preview.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Taxes & charges</dt>
                <dd className="font-semibold">
                  {formatINR(preview.taxPaise + preview.serviceChargePaise)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-bold">Total so far</dt>
                <dd className="font-bold">{formatINR(preview.totalPaise)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted">
              {formatINR(session.subtotalPaise)} across {session.orderCount} order
              {session.orderCount === 1 ? "" : "s"}.
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            You pay only once, at the end — add as many orders as you like.
          </p>

          {requestError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {requestError}
            </p>
          )}
          {billRequested ? (
            <Button size="lg" className="mt-4 w-full" onClick={() => router.push("/bill")}>
              Continue to bill & payment →
            </Button>
          ) : (
            <Button
              size="lg"
              className="mt-4 w-full"
              loading={requesting}
              onClick={requestBill}
            >
              Request final bill
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}
