import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { menuItemSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const item = await db.menuItem.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true } },
      addOns: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!item) return ok({ item: null }, 404);
  return ok({ item: { ...item, tags: JSON.parse(item.tags) as string[] } });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = menuItemSchema.partial().parse(await req.json());

  const item = await db.$transaction(async (tx) => {
    // Replace add-ons wholesale when provided.
    if (body.addOns) {
      await tx.menuItemAddOn.deleteMany({ where: { menuItemId: id } });
    }
    return tx.menuItem.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.categoryId ? { categoryId: body.categoryId } : {}),
        ...(body.pricePaise !== undefined ? { pricePaise: body.pricePaise } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
        ...(body.isAvailable !== undefined ? { isAvailable: body.isAvailable } : {}),
        ...(body.isFeatured !== undefined ? { isFeatured: body.isFeatured } : {}),
        ...(body.isChefsPick !== undefined ? { isChefsPick: body.isChefsPick } : {}),
        ...(body.tags ? { tags: JSON.stringify(body.tags) } : {}),
        ...(body.addOns
          ? {
              addOns: {
                create: body.addOns.map((a, i) => ({
                  name: a.name,
                  pricePaise: a.pricePaise,
                  isAvailable: a.isAvailable ?? true,
                  sortOrder: i,
                })),
              },
            }
          : {}),
      },
      include: { addOns: { orderBy: { sortOrder: "asc" } } },
    });
  });
  return ok({ item: { ...item, tags: JSON.parse(item.tags) as string[] } });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  // Keep history intact: block deletion while referenced by orders.
  const used = await db.orderItem.count({ where: { menuItemId: id } });
  if (used > 0) {
    // Soft-delete: hide from menu but preserve order history.
    const item = await db.menuItem.update({
      where: { id },
      data: { isAvailable: false },
    });
    return ok({ item, softDeleted: true });
  }
  await db.menuItem.delete({ where: { id } });
  return ok({ deleted: true });
});
