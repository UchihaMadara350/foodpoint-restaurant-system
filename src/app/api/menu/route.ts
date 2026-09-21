import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";

// Public menu — only available items & active categories.
export const GET = handle(async () => {
  const categories = await db.menuCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, slug: true },
  });
  const items = await db.menuItem.findMany({
    where: { isAvailable: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      addOns: {
        where: { isAvailable: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, pricePaise: true },
      },
    },
  });
  return ok({
    categories,
    items: items.map((i) => ({
      ...i,
      tags: JSON.parse(i.tags) as string[],
    })),
  });
});
