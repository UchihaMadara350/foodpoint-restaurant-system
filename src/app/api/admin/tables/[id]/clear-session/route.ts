import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

const clearSchema = z.object({ confirmed: z.literal(true) });

/**
 * Manually clear an active table session.
 * Requires explicit confirmation. Historical orders/bills/payments are
 * preserved — only the live session is closed and the table released.
 */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  clearSchema.parse(await req.json());

  const session = await db.tableSession.findFirst({
    where: { tableId: id, status: { in: [...ACTIVE_SESSION_STATUSES] } },
    include: { bill: true },
  });
  if (!session) return err("No active session on this table.", 404);

  await db.$transaction(async (tx) => {
    if (session.bill && !["PAID", "CANCELLED"].includes(session.bill.status)) {
      await tx.bill.update({
        where: { id: session.bill.id },
        data: { status: "CANCELLED" },
      });
    }
    await tx.tableSession.update({
      where: { id: session.id },
      data: { status: "CLEARED", closedAt: new Date(), activeLock: null },
    });
    await tx.diningTable.update({
      where: { id },
      data: { status: "AVAILABLE" },
    });
  });
  return ok({ cleared: true });
});
