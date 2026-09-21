"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FoodImage } from "@/components/ui/Controls";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { formatINR } from "@/lib/money";
import { useMenu } from "@/components/customer/MenuProvider";
import { useCustomerMode } from "@/components/customer/CustomerShell";

const STEPS = [
  {
    icon: "🍽️",
    title: "1. Pick your dishes",
    hint: "Browse the menu and add what you like.",
  },
  {
    icon: "💳",
    title: "2. Pay online or at pickup",
    hint: "Your choice — both are quick.",
  },
  {
    icon: "🥡",
    title: "3. Grab & go",
    hint: "Show your order number at the counter.",
  },
];

export default function TakeawayPage() {
  const router = useRouter();
  const { setMode } = useCustomerMode();
  const { items, loading, error, reload } = useMenu();
  const popular = items.filter((i) => i.isAvailable).slice(0, 6);

  const start = () => {
    setMode("takeaway");
    router.push("/menu");
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-[22px] bg-coffee text-white shadow-[var(--shadow-card)]">
        <div className="px-6 py-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/70">
            Takeaway
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-tight tracking-tight">
            Order ahead,
            <br />
            skip the line.
          </h1>
          <p className="mt-3 max-w-sm text-[15px] text-white/80">
            Your food will be hot and packed when you arrive. Pay online now or
            at pickup.
          </p>
          <Button className="mt-6" onClick={start}>
            Start a takeaway order →
          </Button>
        </div>
      </section>

      <section aria-label="How it works">
        <div className="grid gap-3">
          {STEPS.map((s) => (
            <Card key={s.title} className="flex items-center gap-4 p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-primary-soft text-2xl">
                {s.icon}
              </span>
              <div>
                <p className="text-[15px] font-bold">{s.title}</p>
                <p className="text-sm text-muted">{s.hint}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section aria-label="Popular for takeaway">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">
            Popular right now
          </h2>
          <button
            onClick={start}
            className="text-sm font-semibold text-primary-deep hover:underline"
          >
            View all
          </button>
        </div>
        {loading ? (
          <LoadingState label="Loading…" />
        ) : error ? (
          <ErrorState hint={error} onRetry={reload} />
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
            {popular.map((item) => (
              <Link
                key={item.id}
                href={`/menu/${item.id}`}
                onClick={() => setMode("takeaway")}
                className="w-44 shrink-0 overflow-hidden rounded-[14px] border border-line bg-card shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
              >
                <FoodImage src={item.imageUrl} alt={item.name} className="h-28 w-full" />
                <div className="p-3">
                  <p className="truncate text-sm font-bold">{item.name}</p>
                  <p className="mt-1 text-sm font-bold text-primary-deep">
                    {formatINR(item.pricePaise)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
