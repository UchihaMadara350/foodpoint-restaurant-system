import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { menuItemSchema } from "@/lib/validation";
import { slugify } from "@/lib/tokens";

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const categoryId = url.searchParams.get("categoryId");
  const items = await db.menuItem.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(q ? { name: { contains: q } } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      category: { select: { id: true, name: true } },
      addOns: { orderBy: { sortOrder: "asc" } },
    },
  });
  return ok({
    items: items.map((i) => ({ ...i, tags: JSON.parse(i.tags) as string[] })),
  });
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = menuItemSchema.parse(await req.json());
  const count = await db.menuItem.count({ where: { categoryId: body.categoryId } });
  const item = await db.menuItem.create({
    data: {
      name: body.name,
      slug: slugify(body.name),
      description: body.description ?? "",
      categoryId: body.categoryId,
      pricePaise: body.pricePaise,
      imageUrl: body.imageUrl ?? "",
      isAvailable: body.isAvailable ?? true,
      isFeatured: body.isFeatured ?? false,
      isChefsPick: body.isChefsPick ?? false,
      tags: JSON.stringify(body.tags ?? []),
      sortOrder: count,
      addOns: {
        create: (body.addOns ?? []).map((a, i) => ({
          name: a.name,
          pricePaise: a.pricePaise,
          isAvailable: a.isAvailable ?? true,
          sortOrder: i,
        })),
      },
    },
    include: { addOns: true },
  });
  return ok({ item }, 201);
});
