import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { settingsSchema } from "@/lib/validation";

export const GET = handle(async () => {
  await requireAdmin();
  const settings = await db.restaurantSetting.findUnique({ where: { id: "default" } });
  return ok({ settings });
});

export const PATCH = handle(async (req: Request) => {
  await requireAdmin();
  const body = settingsSchema.parse(await req.json());
  const settings = await db.restaurantSetting.upsert({
    where: { id: "default" },
    create: { id: "default", ...body },
    update: body,
  });
  return ok({ settings });
});
