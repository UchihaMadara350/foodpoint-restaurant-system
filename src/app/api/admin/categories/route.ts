import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { categorySchema } from "@/lib/validation";
import { slugify } from "@/lib/tokens";

export const GET = handle(async () => {
  await requireAdmin();
  const categories = await db.menuCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { items: true } } },
  });
  return ok({ categories });
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = categorySchema.parse(await req.json());
  const count = await db.menuCategory.count();
  const category = await db.menuCategory.create({
    data: {
      name: body.name,
      slug: slugify(body.name),
      isActive: body.isActive ?? true,
      sortOrder: body.sortOrder ?? count,
    },
  });
  return ok({ category }, 201);
});
