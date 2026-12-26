# FoodPoint — QR Code Restaurant Ordering & Management System

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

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
npm run db:push:local       # create the local SQLite database
npm run db:seed:local       # demo menu, tables, admin
npm run dev                 # http://localhost:3000
```

Local dev uses SQLite via `prisma/schema.local.prisma` (zero setup).
`prisma/schema.prisma` is the canonical **PostgreSQL** schema used in production;
keep the two files in sync — only the datasource provider may differ.

Demo admin: `admin@foodpoint.local` / `admin123` — **change or disable before production.**

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Local: SQLite `file:./dev.db`. Production: Postgres connection string |
| `SESSION_PASSWORD` | 32+ char random string sealing the admin session cookie |
| `ADMIN_PASSWORD` | admin password used when seeding (default `admin123` if unset) |
| `NEXT_PUBLIC_APP_URL` | public base URL (used in QR codes) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | online payments (leave empty to disable; cash still works) |
| `RAZORPAY_WEBHOOK_SECRET` | verifies Razorpay webhook callbacks |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | public key for the checkout widget |

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm start` — production build and serve
- `npx tsc --noEmit` — type check
- `npm run db:push:local` / `db:migrate:local` / `db:seed:local` — local SQLite database tasks
- `npm run prisma:generate:local` — regenerate the Prisma client for local SQLite dev

## Deploying

Vercel + Postgres (e.g. Neon via the Vercel Marketplace):

1. Import this repo in Vercel and add a Postgres database — `DATABASE_URL` is injected automatically.
2. Set env vars: `SESSION_PASSWORD` (32+ random chars), `ADMIN_PASSWORD` (strong password for the first seed), `SEED_DATABASE=true` for the first deploy only, and `NEXT_PUBLIC_APP_URL` once you know the deployment URL.
3. Deploy. The `vercel-build` script runs `prisma generate && prisma db push`, seeds once when `SEED_DATABASE=true`, then `next build`.
4. After the first deploy, remove `SEED_DATABASE`, set `NEXT_PUBLIC_APP_URL` to the real URL, and redeploy so QR codes point at the right domain.

Never commit `.env`. Set all secrets above as environment variables.

## Key design rules

- Table occupancy, prices, totals, discounts, and payment state are **server-controlled**; the client is never trusted with them
- Money is stored and calculated in **integer paise**
- Orders and payments are **idempotent** (safe to retry); Razorpay callbacks are signature-verified server-side
- A table stays occupied until the bill is fully settled or the admin explicitly clears it; history is never deleted

## Author

Built by [Rishi Bapna](https://my-portfolio-nine-eta-65.vercel.app).

---

⭐ **Star this repo if it helped you** — it helps others find free, private, no-signup tools.

## License

MIT © 2026 Rishi Bapna — see [LICENSE](LICENSE).
