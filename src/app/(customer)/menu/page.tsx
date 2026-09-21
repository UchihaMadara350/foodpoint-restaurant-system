"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  FoodImage,
  QuantityStepper,
  SearchInput,
  SegmentedControl,
} from "@/components/ui/Controls";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { formatINR } from "@/lib/money";
import { useMenu, type MenuItem } from "@/components/customer/MenuProvider";
import { useCart } from "@/components/customer/CartProvider";
import { useCustomerMode } from "@/components/customer/CustomerShell";

function VegMark({ tags }: { tags: string[] }) {
  const veg = tags.includes("veg");
  return (
    <span
      className={`inline-grid size-4 shrink-0 place-items-center rounded-[4px] border-2 ${
        veg ? "border-success" : "border-danger"
      }`}
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
    >
      <span className={`size-1.5 rounded-full ${veg ? "bg-success" : "bg-danger"}`} />
    </span>
  );
}

function ItemCard({ item }: { item: MenuItem }) {
  const { addLine, lines, updateLine } = useCart();
  const toast = useToast();
  const line = lines.find(
    (l) => l.menuItemId === item.id && l.addOns.length === 0 && !l.note,
  );

  const quickAdd = () => {
    addLine({ menuItemId: item.id, quantity: 1, note: "", addOns: [] });
    toast("success", `${item.name} added`);
  };

  return (
    <Card className="flex gap-3 p-3">
      <Link
        href={`/menu/${item.id}`}
        className="shrink-0"
        aria-label={`View ${item.name}`}
      >
        <FoodImage
          src={item.imageUrl}
          alt={item.name}
          className="size-24 rounded-[10px]"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <VegMark tags={item.tags} />
          <Link href={`/menu/${item.id}`} className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-snug hover:text-primary-deep">
              {item.name}
            </h3>
          </Link>
        </div>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted">
          {item.description}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {item.isChefsPick && <Badge tone="primary">Chef's pick</Badge>}
          {item.tags.includes("spicy") && <Badge tone="danger">Spicy</Badge>}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-display text-lg font-bold text-primary-deep">
            {formatINR(item.pricePaise)}
          </span>
          {item.addOns.length > 0 ? (
            <Link href={`/menu/${item.id}`}>
              <Button size="sm" variant="secondary">
                Add +
              </Button>
            </Link>
          ) : line ? (
            <QuantityStepper
              small
              value={line.quantity}
              onChange={(v) => updateLine(line.key, { quantity: v })}
            />
          ) : (
            <Button size="sm" variant="secondary" onClick={quickAdd}>
              Add +
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading menu…" />}>
      <MenuInner />
    </Suspense>
  );
}

function MenuInner() {
  const searchParams = useSearchParams();
  const { items, categories, loading, error, reload } = useMenu();
  const { mode } = useCustomerMode();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>(searchParams.get("cat") ?? "all");
  const [diet, setDiet] = useState<"all" | "veg" | "nonveg">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (!i.isAvailable) return false;
      if (cat !== "all") {
        const c = categories.find((x) => x.id === i.categoryId);
        if (c?.slug !== cat) return false;
      }
      if (diet === "veg" && !i.tags.includes("veg")) return false;
      if (diet === "nonveg" && i.tags.includes("veg")) return false;
      if (q && !`${i.name} ${i.description}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [items, categories, cat, diet, query]);

  const grouped = useMemo(() => {
    if (cat !== "all" || query.trim()) return [{ name: "", items: filtered }];
    return categories
      .map((c) => ({
        name: c.name,
        items: filtered.filter((i) => i.categoryId === c.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered, categories, cat, query]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Menu</h1>
        <p className="text-sm text-muted">
          {mode === "dinein"
            ? "Ordering for dine-in — items go to your table's tab."
            : "Ordering for takeaway."}{" "}
          Prices include taxes.
        </p>
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search dishes…"
      />

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
        {[{ id: "all", slug: "all", name: "All" }, ...categories].map((c) => (
          <button
            key={c.slug}
            role="tab"
            aria-selected={cat === c.slug}
            onClick={() => setCat(c.slug)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
              cat === c.slug
                ? "border-primary bg-primary text-white"
                : "border-line bg-card text-muted hover:border-primary/50"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <SegmentedControl
        ariaLabel="Dietary preference"
        value={diet}
        onChange={setDiet}
        options={[
          { value: "all", label: "All" },
          { value: "veg", label: "Veg" },
          { value: "nonveg", label: "Non-veg" },
        ]}
      />

      {loading ? (
        <LoadingState label="Loading menu…" />
      ) : error ? (
        <ErrorState hint={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No dishes found"
          hint="Try a different search or category."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                setCat("all");
                setDiet("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        grouped.map((g) => (
          <section key={g.name || "results"} aria-label={g.name || "Results"}>
            {g.name && (
              <h2 className="mb-2 font-display text-lg font-bold tracking-tight">
                {g.name}
                <span className="ml-2 text-sm font-sans font-semibold text-muted">
                  {g.items.length}
                </span>
              </h2>
            )}
            <div className="flex flex-col gap-3">
              {g.items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
