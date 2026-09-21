import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

function dayBounds(d: Date) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return { start, end };
}

export const GET = handle(async () => {
  await requireAdmin();
  const now = new Date();
  const { start: todayStart, end: todayEnd } = dayBounds(now);

  const settledPayments = await db.payment.findMany({
    where: {
      status: { in: ["SUCCESS", "CASH_CONFIRMED"] },
      createdAt: { gte: todayStart, lt: todayEnd },
    },
    select: { amountPaise: true, method: true },
  });
  const todayRevenue = settledPayments.reduce((s, p) => s + p.amountPaise, 0);

  const todayOrders = await db.order.count({
    where: { createdAt: { gte: todayStart, lt: todayEnd } },
  });

  const [activeTables, totalTables] = await Promise.all([
    db.diningTable.count({ where: { status: "OCCUPIED" } }),
    db.diningTable.count({ where: { isActive: true } }),
  ]);

  const pendingReservations = await db.reservation.count({
    where: { status: "PENDING" },
  });

  const activeOrders = await db.order.findMany({
    where: { status: "RECEIVED" },
    orderBy: { createdAt: "desc" },
    take: 12,
    include: {
      items: { select: { name: true, quantity: true } },
      tableSession: { include: { table: { select: { number: true } } } },
    },
  });

  const recentOrders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    include: {
      tableSession: { include: { table: { select: { number: true } } } },
    },
  });

  const tables = await db.diningTable.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      sessions: {
        where: { status: { in: [...ACTIVE_SESSION_STATUSES] } },
        include: { orders: { select: { totalPaise: true, status: true } } },
        take: 1,
      },
    },
  });

  // Revenue last 7 days.
  const revenueByDay: { date: string; revenuePaise: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
    const { start, end } = dayBounds(d);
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

  const methodSplit = {
    ONLINE: settledPayments.filter((p) => p.method === "ONLINE").reduce((s, p) => s + p.amountPaise, 0),
    CASH: settledPayments.filter((p) => p.method === "CASH").reduce((s, p) => s + p.amountPaise, 0),
    MIXED: settledPayments.filter((p) => p.method === "MIXED").reduce((s, p) => s + p.amountPaise, 0),
  };

  return ok({
    kpis: {
      todayRevenuePaise: todayRevenue,
      todayOrders,
      activeTables,
      totalTables,
      pendingReservations,
    },
    activeOrders: activeOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      type: o.type,
      status: o.status,
      totalPaise: o.totalPaise,
      tableNumber: o.tableSession?.table.number ?? null,
      customerName: o.customerName,
      createdAt: o.createdAt,
      items: o.items,
    })),
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      type: o.type,
      status: o.status,
      totalPaise: o.totalPaise,
      paymentStatus: o.paymentStatus,
      tableNumber: o.tableSession?.table.number ?? null,
      customerName: o.customerName,
      createdAt: o.createdAt,
    })),
    tables: tables.map((t) => {
      const s = t.sessions[0];
      return {
        id: t.id,
        number: t.number,
        capacity: t.capacity,
        status: t.status,
        session: s
          ? {
              id: s.id,
              status: s.status,
              startedAt: s.startedAt,
              orderCount: s.orders.length,
              totalPaise: s.orders
                .filter((o) => o.status !== "CANCELLED")
                .reduce((sum, o) => sum + o.totalPaise, 0),
            }
          : null,
      };
    }),
    revenueByDay,
    methodSplit,
  });
});
