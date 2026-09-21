import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { categorySchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = categorySchema.partial().parse(await req.json());
  const category = await db.menuCategory.update({ where: { id }, data: body });
  return ok({ category });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const items = await db.menuItem.count({ where: { categoryId: id } });
  if (items > 0) {
    return err(
      "This category has menu items. Move or delete them first.",
      409,
    );
  }
  await db.menuCategory.delete({ where: { id } });
  return ok({ deleted: true });
});
