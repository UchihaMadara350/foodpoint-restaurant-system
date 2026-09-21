import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const take = Math.min(200, Math.max(1, Number(url.searchParams.get("take") ?? 100)));

  const payments = await db.payment.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take,
    include: {
      bill: {
        select: {
          billNumber: true,
          tableSession: { select: { table: { select: { number: true } } } },
        },
      },
      order: { select: { orderNumber: true, type: true } },
    },
  });

  const totals = await db.payment.groupBy({
    by: ["method"],
    where: { status: { in: ["SUCCESS", "CASH_CONFIRMED"] } },
    _sum: { amountPaise: true },
    _count: true,
  });
  const pendingCash = await db.payment.aggregate({
    where: { status: "CASH_PENDING" },
    _sum: { cashPaise: true },
    _count: true,
  });

  return ok({
    payments: payments.map((p) => ({
      id: p.id,
      reference: p.reference,
      method: p.method,
      status: p.status,
      onlinePaise: p.onlinePaise,
      cashPaise: p.cashPaise,
      amountPaise: p.amountPaise,
      razorpayPaymentId: p.razorpayPaymentId,
      billNumber: p.bill?.billNumber ?? null,
      tableNumber: p.bill?.tableSession.table.number ?? null,
      orderNumber: p.order?.orderNumber ?? null,
      orderType: p.order?.type ?? null,
      createdAt: p.createdAt,
    })),
    summary: {
      byMethod: totals.map((t) => ({
        method: t.method,
        totalPaise: t._sum.amountPaise ?? 0,
        count: t._count,
      })),
      pendingCashPaise: pendingCash._sum.cashPaise ?? 0,
      pendingCashCount: pendingCash._count,
    },
  });
});
