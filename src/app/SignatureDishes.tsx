"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { get } from "@/lib/api";
import { formatINR } from "@/lib/money";

type MenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  description: string;
  tags: string[];
};

const PICKS = [
  {
    name: "Butter Chicken",
    image: "/images/landing/dish-butter-chicken.jpg",
    alt: "Butter chicken in makhani gravy, served in a dark ceramic bowl",
  },
  {
    name: "Chicken Biryani",
    image: "/images/landing/dish-biryani.jpg",
    alt: "Chicken dum biryani with saffron rice in a dark handi pot",
  },
  {
    name: "Kulfi Falooda",
    image: "/images/landing/dish-kulfi.jpg",
    alt: "Kulfi falooda dessert with rose syrup and pistachios",
  },
];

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

/** Signature dishes pulled live from the real menu, plated with editorial photography. */
export function SignatureDishes() {
  const [dishes, setDishes] = useState<(MenuItem & { image: string; alt: string })[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    get<{ items: MenuItem[] }>("/api/menu")
      .then((d) => {
        if (!alive) return;
        const byName = new Map(d.items.map((i) => [i.name, i]));
        const found = PICKS.flatMap((p) => {
          const item = byName.get(p.name);
          return item ? [{ ...item, image: p.image, alt: p.alt }] : [];
        });
        setDishes(found);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (failed || (dishes && dishes.length === 0)) return null;

  return (
    <section aria-labelledby="signature-heading" className="mx-auto w-full max-w-6xl px-4 py-14 md:py-20">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-primary-deep">
            Chef&apos;s signatures
          </p>
          <h2 id="signature-heading" className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">
            Dishes we&apos;re known for
          </h2>
        </div>
        <Link href="/menu" className="shrink-0 text-sm font-bold text-primary-deep hover:underline">
          Full menu →
        </Link>
      </div>

      {!dishes ? (
        <div className="grid gap-5 sm:grid-cols-3" aria-label="Loading signature dishes">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse overflow-hidden rounded-[14px] border border-line bg-card">
              <div className="aspect-[4/3] bg-line/60" />
              <div className="space-y-2 p-5">
                <div className="h-4 w-2/3 rounded bg-line/70" />
                <div className="h-3 w-full rounded bg-line/50" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-3">
          {dishes.map((d) => (
            <Link
              key={d.id}
              href={`/menu/${d.id}`}
              className="group overflow-hidden rounded-[14px] border border-line bg-card shadow-[var(--shadow-card)] transition-all hover:-translate-y-1 hover:shadow-[var(--shadow-pop)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image
                  src={d.image}
                  alt={d.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-bold leading-snug">{d.name}</h3>
                  <VegMark tags={d.tags} />
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{d.description}</p>
                <p className="mt-3 font-display text-lg font-bold text-primary-deep">
                  {formatINR(d.pricePaise)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
