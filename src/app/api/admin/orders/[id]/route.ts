import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";

const patchSchema = z.object({
  status: z.enum(["RECEIVED", "SERVED", "CANCELLED"]),
});

// Admin: order detail + status update.
export const GET = handle(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    await requireAdmin();
    const { id } = await ctx.params;
    const o = await db.order.findUnique({
      where: { id },
      include: {
        items: { include: { addOns: true } },
        tableSession: { include: { table: { select: { number: true } } } },
        payments: true,
      },
    });
    if (!o) return err("Order not found.", 404);
    return ok({
      order: {
        id: o.id,
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        paymentStatus: o.paymentStatus,
        tableNumber: o.tableSession?.table.number ?? null,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        customerEmail: o.customerEmail,
        pickupTime: o.pickupTime,
        note: o.note,
        subtotalPaise: o.subtotalPaise,
        taxPaise: o.taxPaise,
        discountPaise: o.discountPaise,
        totalPaise: o.totalPaise,
        createdAt: o.createdAt,
        items: o.items,
        payments: o.payments,
      },
    });
  },
);

export const PATCH = handle(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    await requireAdmin();
    const { id } = await ctx.params;
    const { status } = patchSchema.parse(await req.json());
    const order = await db.order.update({
      where: { id },
      data: { status },
      select: { id: true, orderNumber: true, status: true },
    });
    return ok({ order });
  },
);
