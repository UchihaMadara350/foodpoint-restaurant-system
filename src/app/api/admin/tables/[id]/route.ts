import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { tableSchema } from "@/lib/validation";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = tableSchema.partial().parse(await req.json());
  if (body.number) {
    const clash = await db.diningTable.findFirst({
      where: { number: body.number, id: { not: id } },
    });
    if (clash) return err(`Table ${body.number} already exists.`, 409);
  }
  const table = await db.diningTable.update({ where: { id }, data: body });
  return ok({ table });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const active = await db.tableSession.findFirst({
    where: { tableId: id, status: { in: [...ACTIVE_SESSION_STATUSES] } },
    select: { id: true },
  });
  if (active) {
    return err("Cannot delete a table with an active session. Clear the session first.", 409);
  }
  await db.diningTable.delete({ where: { id } });
  return ok({ deleted: true });
});
