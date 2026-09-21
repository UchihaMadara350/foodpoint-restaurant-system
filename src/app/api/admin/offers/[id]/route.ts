import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { offerSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = offerSchema.partial().parse(await req.json());
  const offer = await db.offer.update({
    where: { id },
    data: {
      ...body,
      code: body.code ? body.code.trim().toUpperCase() : undefined,
      categoryId: body.categoryId === null ? null : body.categoryId,
      startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
      endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
    },
  });
  return ok({ offer });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  await db.offer.delete({ where: { id } });
  return ok({ deleted: true });
});
