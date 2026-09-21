# FoodPoint

A production-oriented restaurant ordering and management web app. Customers order from their table by scanning a QR code (or order takeaway); a single admin runs the whole floor — tables, menu, orders, payments, reservations, offers, and analytics.

**Two experiences, nothing else:** Customer and one Admin. No kitchen/staff roles, no multi-restaurant complexity.

## Features

- **QR table sessions** — each table has a revocable secure QR token; one active session per table enforced at the database level
- **Dine-in flow** — scan → browse menu → place multiple orders → pay once at the final bill
- **Takeaway flow** — order ahead, pay online or at pickup
- **Payments** — Razorpay online, cash (admin-confirmed), and exact-sum mixed split; INR in integer paise, server-verified signatures, idempotent
- **Admin console** — live dashboard, orders, tables + QR management, menu/categories/add-ons, reservations, offers, payments, analytics, printable receipts, settings
- **Reservations** and **offer codes** (percent / flat, minimum order, usage limits)

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 6 (SQLite dev, Postgres-ready) · Razorpay

## Getting started

```bash
npm install
cp .env.example .env        # fill in secrets (see below)
npx prisma migrate dev      # create the database
npm run db:seed             # demo menu, tables, admin
npm run dev                 # http://localhost:3000
```

Demo admin: `admin@foodpoint.local` / `admin123` — **change or disable before production.**

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite `file:./dev.db` locally; Postgres URL in production |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of the admin password (seeded default is `admin123`) |
| `SESSION_SECRET` | signs admin session cookies |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | online payments (leave empty to disable; cash still works) |
| `RAZORPAY_WEBHOOK_SECRET` | verifies Razorpay webhook callbacks |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | public key for the checkout widget |

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm start` — production build and serve
- `npx tsc --noEmit` — type check
- `npm run db:seed` — reseed demo data (idempotent)

## Deploying

Deploy to Vercel (or any Node host) with a Postgres `DATABASE_URL` and run `prisma migrate deploy` on release. Set all secrets above as environment variables — never commit `.env`.

## Key design rules

- Table occupancy, prices, totals, discounts, and payment state are **server-controlled**; the client is never trusted with them
- Money is stored and calculated in **integer paise**
- Orders and payments are **idempotent** (safe to retry); Razorpay callbacks are signature-verified server-side
- A table stays occupied until the bill is fully settled or the admin explicitly clears it; history is never deleted
