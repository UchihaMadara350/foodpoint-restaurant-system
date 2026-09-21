import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SessionCta } from "./SessionCta";
import { SignatureDishes } from "./SignatureDishes";

export const metadata: Metadata = {
  title: "FoodPoint — Fine Indian Dining",
  description:
    "Slow-simmered classics, tandoor-fresh breads and desserts worth saving room for. Dine in, order takeaway, or book a table at FoodPoint.",
};

const GALLERY = [
  {
    src: "/images/landing/hero.jpg",
    alt: "Candlelit dining room with set tables and warm brass lamps",
  },
  {
    src: "/images/landing/chef.jpg",
    alt: "Chef garnishing a plated dish in a dark elegant kitchen",
  },
  {
    src: "/images/landing/dish-butter-chicken.jpg",
    alt: "Butter chicken in makhani gravy, served in a dark ceramic bowl",
  },
  {
    src: "/images/landing/dish-biryani.jpg",
    alt: "Chicken dum biryani with saffron rice in a dark handi pot",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-cream text-ink">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="FoodPoint home">
            <span
              aria-hidden
              className="grid size-10 place-items-center rounded-[12px] bg-mark font-display text-2xl font-bold text-mark-ink"
            >
              F
            </span>
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              FoodPoint
            </span>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            <Link href="/menu" className="text-sm font-bold text-white/90 transition-colors hover:text-white">
              Menu
            </Link>
            <Link href="/book" className="text-sm font-bold text-white/90 transition-colors hover:text-white">
              Book a Table
            </Link>
            <Link href="/takeaway" className="text-sm font-bold text-white/90 transition-colors hover:text-white">
              Takeaway
            </Link>
          </nav>
          <Link
            href="/menu"
            className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-primary px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-primary-deep active:scale-[0.98]"
          >
            Order Now
          </Link>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────── */}
      <section aria-label="Welcome to FoodPoint" className="relative flex min-h-[94svh] items-end overflow-hidden bg-coffee">
        <Image
          src="/images/landing/hero.jpg"
          alt="Candlelit dining room of FoodPoint with set tables, brass lamps and warm terracotta walls"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/25" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-16 pt-44 md:pb-24">
          <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-white/70">
            Fine Indian dining · Bengaluru
          </p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl font-semibold leading-[1.05] tracking-tight text-white md:text-7xl">
            Where every meal feels like a celebration.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 md:text-lg">
            Slow-simmered classics, tandoor-fresh breads and desserts worth
            saving room for — dine in beneath candlelight, order takeaway,
            or book ahead for the evening.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/menu"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-primary px-7 text-[15px] font-bold text-white shadow-sm transition-all hover:bg-primary-deep active:scale-[0.98]"
            >
              Explore Menu
            </Link>
            <Link
              href="/book"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] border border-white/40 px-7 text-[15px] font-bold text-white transition-all hover:bg-white/10 active:scale-[0.98]"
            >
              Book a Table
            </Link>
          </div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
            Open daily 11 AM – 11 PM · Dine-in · Takeaway · Reservations
          </p>
        </div>
      </section>

      <SessionCta />

      {/* ── Story ──────────────────────────────────────────── */}
      <section aria-labelledby="story-heading" className="mx-auto w-full max-w-6xl px-4 py-14 md:py-20">
        <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[18px] shadow-[var(--shadow-card)] md:aspect-[4/3]">
            <Image
              src="/images/landing/chef.jpg"
              alt="FoodPoint chef finishing a plated dish in a dark elegant kitchen"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-primary-deep">
              Our story
            </p>
            <h2 id="story-heading" className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">
              A love letter to the Indian kitchen.
            </h2>
            <p className="mt-4 leading-relaxed text-muted">
              FoodPoint began with a single tandoor and a family recipe book.
              Today our chefs still grind masalas fresh each morning, simmer
              dals overnight, and pull naan to order — the slow way, because
              flavour can&apos;t be rushed.
            </p>
            <p className="mt-3 leading-relaxed text-muted">
              Whether you&apos;re settling in for a long dinner or grabbing
              takeaway on the way home, everything is cooked fresh and served
              with the same care.
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {[
                ["25+", "Dishes on the menu"],
                ["12", "Candlelit tables"],
                ["4.9", "Guest rating"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-3xl font-bold text-primary-deep">{v}</dd>
                  <dd className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <SignatureDishes />

      {/* ── Gallery ────────────────────────────────────────── */}
      <section aria-labelledby="gallery-heading" className="border-y border-line bg-card py-14 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-primary-deep">
            Atmosphere
          </p>
          <h2 id="gallery-heading" className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">
            Moments at FoodPoint
          </h2>
        </div>
        <div className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:justify-center">
          {GALLERY.map((g) => (
            <figure key={g.src} className="w-72 shrink-0 snap-start overflow-hidden rounded-[14px] shadow-[var(--shadow-card)] md:w-80">
              <div className="relative aspect-[4/3]">
                <Image src={g.src} alt={g.alt} fill sizes="(max-width: 768px) 72vw, 320px" className="object-cover" />
              </div>
              <figcaption className="sr-only">{g.alt}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ── Visit us ───────────────────────────────────────── */}
      <section aria-labelledby="visit-heading" className="bg-coffee py-14 text-white md:py-20">
        <div className="mx-auto w-full max-w-6xl px-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-white/60">
            Visit us
          </p>
          <h2 id="visit-heading" className="mt-2 font-display text-3xl font-bold tracking-tight md:text-4xl">
            We&apos;d love to host you.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[14px] bg-white/5 p-6 backdrop-blur">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-white/60">Hours</h3>
              <p className="mt-3 leading-relaxed text-white/90">
                Monday – Sunday
                <br />
                11:00 AM – 11:00 PM
              </p>
              <p className="mt-2 text-sm text-white/60">Kitchen closes at 10:30 PM</p>
            </div>
            <div className="rounded-[14px] bg-white/5 p-6 backdrop-blur">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-white/60">Find us</h3>
              <address className="mt-3 leading-relaxed text-white/90 not-italic">
                21, 100 Feet Road
                <br />
                Indiranagar, Bengaluru
                <br />
                Karnataka 560038
              </address>
            </div>
            <div className="rounded-[14px] bg-white/5 p-6 backdrop-blur">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-white/60">Contact</h3>
              <p className="mt-3 leading-relaxed text-white/90">
                <a href="tel:+918041234567" className="hover:underline">+91 80 4123 4567</a>
                <br />
                <a href="mailto:hello@foodpoint.example" className="hover:underline">hello@foodpoint.example</a>
              </p>
              <p className="mt-2 text-sm text-white/60">
                Dining in? Scan the QR code on your table to order from your seat.
              </p>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/book"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-primary px-7 text-[15px] font-bold text-white transition-all hover:bg-primary-deep active:scale-[0.98]"
            >
              Reserve a Table
            </Link>
            <Link
              href="/takeaway"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] border border-white/40 px-7 text-[15px] font-bold text-white transition-all hover:bg-white/10 active:scale-[0.98]"
            >
              Order Takeaway
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="bg-cream">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-5 px-4 py-10 text-center">
          <Link href="/" className="flex items-center gap-2.5" aria-label="FoodPoint home">
            <span aria-hidden className="grid size-9 place-items-center rounded-[11px] bg-mark font-display text-xl font-bold text-mark-ink">
              F
            </span>
            <span className="font-display text-xl font-bold tracking-tight">FoodPoint</span>
          </Link>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/menu" className="text-sm font-semibold text-muted hover:text-ink">Menu</Link>
            <Link href="/book" className="text-sm font-semibold text-muted hover:text-ink">Book a Table</Link>
            <Link href="/takeaway" className="text-sm font-semibold text-muted hover:text-ink">Takeaway</Link>
            <Link href="/cart" className="text-sm font-semibold text-muted hover:text-ink">Cart</Link>
          </nav>
          <p className="text-xs text-muted">
            Dine-in · Takeaway · Table reservations · © 2026 FoodPoint
          </p>
        </div>
      </footer>
    </div>
  );
}
