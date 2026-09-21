"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FoodImage } from "@/components/ui/Controls";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";
import { formatINR } from "@/lib/money";
import { useMenu } from "@/components/customer/MenuProvider";
import { useSession } from "@/components/customer/useSession";
import { useCustomerMode } from "@/components/customer/CustomerShell";

function VegMark({ tags }: { tags: string[] }) {
  const veg = tags.includes("veg");
  return (
    <span
      className={`inline-grid size-4 place-items-center rounded-[4px] border-2 ${
        veg ? "border-success" : "border-danger"
      }`}
      title={veg ? "Veg" : "Non-veg"}
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
    >
      <span
        className={`size-1.5 rounded-full ${veg ? "bg-success" : "bg-danger"}`}
      />
    </span>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { mode, setMode } = useCustomerMode();
  const { items, categories, loading, error, reload } = useMenu();
  const { session } = useSession();
  const [scanInfo, setScanInfo] = useState(false);

  const featured = items.filter((i) => i.isFeatured && i.isAvailable).slice(0, 8);

  const quickActions = [
    {
      title: "Dine-in",
      hint: "At a table? Scan its QR to order.",
      icon: "📱",
      onClick: () => setScanInfo(true),
    },
    {
      title: "Browse menu",
      hint: "See what's cooking today.",
      icon: "🍽️",
      onClick: () => router.push("/menu"),
    },
    {
      title: "Book a table",
      hint: "Reserve ahead, skip the wait.",
      icon: "📅",
      onClick: () => router.push("/book"),
    },
    {
      title: "Takeaway",
      hint: "Order ahead, pick it up.",
      icon: "🥡",
      onClick: () => {
        setMode("takeaway");
        router.push("/menu");
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {session && (
        <Link
          href="/session"
          className="flex items-center justify-between gap-3 rounded-[14px] bg-coffee px-5 py-4 text-white shadow-[var(--shadow-card)]"
        >
          <span>
            <span className="block text-sm font-semibold text-white/70">
              You're dining with us
            </span>
            <span className="font-display text-xl font-bold">
              Table {session.tableNumber} · Resume →
            </span>
          </span>
          <Badge tone="success">Active</Badge>
        </Link>
      )}

      <section className="overflow-hidden rounded-[22px] bg-coffee text-white shadow-[var(--shadow-card)]">
        <div className="px-6 py-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">
            FoodPoint
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight">
            Good food,
            <br />
            served fast.
          </h1>
          <p className="mt-3 max-w-sm text-[15px] text-white/80">
            Order from your table, book ahead, or grab takeaway — all in one
            place.
          </p>
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Ways to order">
            {["Dine-in", "Takeaway", "Reservations"].map((t) => (
              <span
                key={t}
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold"
              >
                {t}
              </span>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => router.push("/menu")}
              className="border-0"
            >
              Browse menu
            </Button>
            <Button
              variant="ghost"
              onClick={() => router.push("/book")}
              className="text-white hover:bg-white/10 hover:text-white"
            >
              Book a table
            </Button>
          </div>
        </div>
      </section>

      <section aria-label="Quick actions">
        <div className="grid grid-cols-2 gap-3">
          {quickActions.map((a) => (
            <button
              key={a.title}
              onClick={a.onClick}
              className="rounded-[14px] border border-line bg-card p-4 text-left shadow-[var(--shadow-card)] transition-all hover:border-primary/50 active:scale-[0.98]"
            >
              <span className="text-2xl" aria-hidden>
                {a.icon}
              </span>
              <span className="mt-2 block text-[15px] font-bold">{a.title}</span>
              <span className="mt-0.5 block text-xs text-muted">{a.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Categories">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">
            Categories
          </h2>
          <Link
            href="/menu"
            className="text-sm font-semibold text-primary-deep hover:underline"
          >
            View all
          </Link>
        </div>
        {loading ? (
          <LoadingState label="Loading menu…" />
        ) : error ? (
          <ErrorState hint={error} onRetry={reload} />
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/menu?cat=${c.slug}`}
                className="shrink-0 rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold shadow-sm hover:border-primary/60"
              >
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Featured dishes">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">
            Featured today
          </h2>
          <Link
            href="/menu"
            className="text-sm font-semibold text-primary-deep hover:underline"
          >
            Full menu
          </Link>
        </div>
        {loading ? (
          <LoadingState label="Loading dishes…" />
        ) : error ? (
          <ErrorState hint={error} onRetry={reload} />
        ) : featured.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted">
            Our chefs are updating today's specials — check the full menu.
          </Card>
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
            {featured.map((item) => (
              <Link
                key={item.id}
                href={`/menu/${item.id}`}
                className="w-44 shrink-0 overflow-hidden rounded-[14px] border border-line bg-card shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
              >
                <FoodImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-28 w-full"
                />
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold leading-snug">{item.name}</p>
                    <VegMark tags={item.tags} />
                  </div>
                  <p className="mt-1 font-display text-base font-bold text-primary-deep">
                    {formatINR(item.pricePaise)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="rounded-[14px] bg-card p-5 text-center text-xs text-muted">
        <p className="font-display text-base font-bold text-ink">FoodPoint</p>
        <p className="mt-1">
          Dine-in · Takeaway · Table reservations
          {mode === "takeaway" ? " · ordering for takeaway" : ""}
        </p>
      </footer>

      <Modal
        open={scanInfo}
        onClose={() => setScanInfo(false)}
        title="Dining in with us?"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-primary-soft text-3xl">
            📱
          </span>
          <p className="text-[15px] leading-relaxed text-muted">
            Every table has its own QR code. Open your phone's camera, point it
            at the code on your table, and tap the link — your table session
            starts automatically and you can order right away.
          </p>
          <p className="text-[15px] leading-relaxed text-muted">
            No app download, no sign-up needed.
          </p>
          <Button onClick={() => setScanInfo(false)}>Got it</Button>
        </div>
      </Modal>
    </div>
  );
}
