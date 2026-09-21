import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import {
  getCustomerSession,
  clearCustomerSessionCookie,
} from "@/lib/customer-session";
import { sessionSignature } from "@/lib/session-sync";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

// Current customer session: table, orders, live totals.
export const GET = handle(async () => {
  const session = await getCustomerSession();
  if (!session) return ok({ session: null, signature: null });

  const orders = await db.order.findMany({
    where: { tableSessionId: session.id },
    orderBy: { createdAt: "asc" },
    include: {
      items: { include: { addOns: true } },
    },
  });
  const subtotal = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((s, o) => s + o.totalPaise, 0);

  const bill = await db.bill.findUnique({
    where: { tableSessionId: session.id },
  });

  const signature = await sessionSignature(session.id);

  return ok({
    signature,
    session: {
      id: session.id,
      tableNumber: session.table.number,
      status: session.status,
      startedAt: session.startedAt,
      orderCount: orders.length,
      subtotalPaise: subtotal,
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        totalPaise: o.totalPaise,
        createdAt: o.createdAt,
        items: o.items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          lineTotalPaise: i.lineTotalPaise,
          addOns: i.addOns.map((a) => ({
            name: a.name,
            quantity: a.quantity,
            pricePaise: a.pricePaise,
          })),
        })),
      })),
      bill: bill
        ? {
            id: bill.id,
            billNumber: bill.billNumber,
            status: bill.status,
            totalPaise: bill.totalPaise,
          }
        : null,
    },
  });
});

// Leave the table. Only allowed when nothing is owed; otherwise staff must clear.
export const DELETE = handle(async () => {
  const session = await getCustomerSession();
  if (!session) return ok({ left: true });

  const openOrders = await db.order.count({
    where: {
      tableSessionId: session.id,
      status: { not: "CANCELLED" },
    },
  });
  const bill = await db.bill.findUnique({
    where: { tableSessionId: session.id },
  });
  if (openOrders > 0 || (bill && bill.status !== "PAID" && bill.status !== "CANCELLED")) {
    return err(
      "You have unpaid orders on this table. Please request the final bill and pay, or ask staff for help.",
      409,
    );
  }

  await db.$transaction(async (tx) => {
    await tx.tableSession.update({
      where: { id: session.id },
      data: { status: "CLOSED", closedAt: new Date(), activeLock: null },
    });
    await tx.diningTable.update({
      where: { id: session.tableId },
      data: { status: "AVAILABLE" },
    });
  });
  await clearCustomerSessionCookie();
  return ok({ left: true });
});
