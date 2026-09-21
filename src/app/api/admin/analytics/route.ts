import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";

// Admin: analytics — revenue by day (14d), top items + category split (30d).
export const GET = handle(async () => {
  await requireAdmin();
  const now = new Date();
  const startOfDay = (d: Date) => {
    const s = new Date(d);
    s.setHours(0, 0, 0, 0);
    return s;
  };

  const revenueByDay: { date: string; revenuePaise: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
    const start = startOfDay(d);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    const payments = await db.payment.findMany({
      where: {
        status: { in: ["SUCCESS", "CASH_CONFIRMED"] },
        createdAt: { gte: start, lt: end },
      },
      select: { amountPaise: true },
    });
    revenueByDay.push({
      date: d.toISOString().slice(0, 10),
      revenuePaise: payments.reduce((s, p) => s + p.amountPaise, 0),
    });
  }

  const since30 = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const items = await db.orderItem.findMany({
    where: {
      order: { status: { not: "CANCELLED" }, createdAt: { gte: since30 } },
    },
    select: {
      name: true,
      quantity: true,
      lineTotalPaise: true,
      menuItem: { select: { category: { select: { name: true } } } },
    },
  });

  const byItem = new Map<string, { quantity: number; revenuePaise: number }>();
  const byCategory = new Map<string, number>();
  for (const i of items) {
    const cur = byItem.get(i.name) ?? { quantity: 0, revenuePaise: 0 };
    cur.quantity += i.quantity;
    cur.revenuePaise += i.lineTotalPaise;
    byItem.set(i.name, cur);
    const cat = i.menuItem?.category.name ?? "Other";
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + i.lineTotalPaise);
  }

  const topItems = [...byItem.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, 5);
  const categorySplit = [...byCategory.entries()]
    .map(([category, revenuePaise]) => ({ category, revenuePaise }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise);

  const revenue30d = revenueByDay
    .filter((d) => new Date(d.date) >= startOfDay(since30))
    .reduce((s, d) => s + d.revenuePaise, 0);
  const orders30d = await db.order.count({
    where: { status: { not: "CANCELLED" }, createdAt: { gte: since30 } },
  });

  return ok({
    revenueByDay,
    topItems,
    categorySplit,
    totals: {
      revenue30dPaise: revenue30d,
      orders30d,
      avgOrderPaise: orders30d > 0 ? Math.round(revenue30d / orders30d) : 0,
    },
  });
});
