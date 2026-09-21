import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";

// Admin: list orders with filters + search.
export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const type = url.searchParams.get("type"); // DINE_IN | TAKEAWAY
  const status = url.searchParams.get("status"); // RECEIVED|SERVED|CANCELLED
  const q = url.searchParams.get("q")?.trim();
  const take = Math.min(100, Math.max(1, Number(url.searchParams.get("take") ?? 50)));

  const orders = await db.order.findMany({
    where: {
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q } },
              { customerPhone: { contains: q } },
              { customerName: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      items: { include: { addOns: true } },
      tableSession: { include: { table: { select: { number: true } } } },
      payments: { select: { method: true, status: true, amountPaise: true } },
    },
  });

  return ok({
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      type: o.type,
      status: o.status,
      paymentStatus: o.paymentStatus,
      tableNumber: o.tableSession?.table.number ?? null,
      sessionId: o.tableSessionId,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      subtotalPaise: o.subtotalPaise,
      taxPaise: o.taxPaise,
      discountPaise: o.discountPaise,
      totalPaise: o.totalPaise,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
        lineTotalPaise: i.lineTotalPaise,
        note: i.note,
        addOns: i.addOns,
      })),
      payments: o.payments,
    })),
  });
});
