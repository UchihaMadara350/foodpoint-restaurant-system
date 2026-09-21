"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FoodImage, QuantityStepper } from "@/components/ui/Controls";
import { Field, Textarea } from "@/components/ui/Fields";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { formatINR } from "@/lib/money";
import { useMenu } from "@/components/customer/MenuProvider";
import { useCart } from "@/components/customer/CartProvider";

export default function ItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { items, loading, error, reload } = useMenu();
  const { addLine } = useCart();

  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});

  const item = useMemo(() => items.find((i) => i.id === id), [items, id]);

  if (loading) return <LoadingState label="Loading dish…" />;
  if (error) return <ErrorState hint={error} onRetry={reload} />;
  if (!item)
    return (
      <EmptyState
        title="Dish not found"
        hint="It may have been removed from the menu."
        action={
          <Link href="/menu">
            <Button variant="secondary">Back to menu</Button>
          </Link>
        }
      />
    );

  const addonsTotal = item.addOns.reduce(
    (s, a) => s + (addonQty[a.id] ?? 0) * a.pricePaise,
    0,
  );
  const lineTotal = (item.pricePaise + addonsTotal) * qty;
  const veg = item.tags.includes("veg");

  const handleAdd = () => {
    addLine({
      menuItemId: item.id,
      quantity: qty,
      note: note.trim(),
      addOns: Object.entries(addonQty)
        .filter(([, q]) => q > 0)
        .map(([addOnId, quantity]) => ({ addOnId, quantity })),
    });
    toast("success", `${qty} × ${item.name} added to cart`);
    router.push("/cart");
  };

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/menu"
        className="text-sm font-semibold text-primary-deep hover:underline"
      >
        ← Back to menu
      </Link>

      <div className="overflow-hidden rounded-[22px] border border-line bg-card shadow-[var(--shadow-card)]">
        <FoodImage src={item.imageUrl} alt={item.name} className="h-60 w-full" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {item.name}
            </h1>
            <span
              className={`mt-1 inline-grid size-5 shrink-0 place-items-center rounded-[5px] border-2 ${
                veg ? "border-success" : "border-danger"
              }`}
              role="img"
              aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
            >
              <span
                className={`size-2 rounded-full ${veg ? "bg-success" : "bg-danger"}`}
              />
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.isChefsPick && <Badge tone="primary">Chef's pick</Badge>}
            {item.tags.includes("spicy") && <Badge tone="danger">Spicy</Badge>}
            <Badge tone={veg ? "success" : "warning"}>
              {veg ? "Veg" : "Non-veg"}
            </Badge>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            {item.description || "A house favourite, made fresh to order."}
          </p>
          <p className="mt-3 text-xl font-bold">{formatINR(item.pricePaise)}</p>
        </div>
      </div>

      {item.addOns.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-[15px] font-bold">Add-ons</h2>
          <ul className="flex flex-col gap-3">
            {item.addOns.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold">{a.name}</p>
                  <p className="text-xs text-muted">+{formatINR(a.pricePaise)}</p>
                </div>
                <QuantityStepper
                  small
                  value={addonQty[a.id] ?? 0}
                  onChange={(v) =>
                    setAddonQty((p) => ({ ...p, [a.id]: v }))
                  }
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-5">
        <Field label="Note for the kitchen" htmlFor="item-note" hint="Optional — e.g. less spicy, no onion.">
          <Textarea
            id="item-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything we should know?"
            maxLength={500}
          />
        </Field>
      </Card>

      <div className="sticky bottom-20 flex items-center justify-between gap-4 rounded-[14px] border border-line bg-card p-4 shadow-[var(--shadow-pop)] md:bottom-6">
        <QuantityStepper value={qty} onChange={setQty} min={1} />
        <Button size="lg" onClick={handleAdd} className="flex-1">
          Add · {formatINR(lineTotal)}
        </Button>
      </div>
    </div>
  );
}
