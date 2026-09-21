import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { offerSchema } from "@/lib/validation";

export const GET = handle(async () => {
  await requireAdmin();
  const offers = await db.offer.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { usages: true } } },
  });
  return ok({ offers });
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = offerSchema.parse(await req.json());
  const code = body.code.trim().toUpperCase();
  const clash = await db.offer.findUnique({ where: { code } });
  if (clash) return err(`Offer code ${code} already exists.`, 409);
  if (body.type === "PERCENT" && !body.valueBps) {
    return err("Percentage value is required.", 400);
  }
  if (body.type === "FLAT" && !body.valuePaise) {
    return err("Flat discount value is required.", 400);
  }
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    return err("Invalid offer dates.", 400);
  }
  const offer = await db.offer.create({
    data: {
      name: body.name,
      code,
      type: body.type,
      valueBps: body.valueBps ?? 0,
      valuePaise: body.valuePaise ?? 0,
      categoryId: body.categoryId || null,
      minOrderPaise: body.minOrderPaise ?? 0,
      maxDiscountPaise: body.maxDiscountPaise ?? null,
      startsAt,
      endsAt,
      isActive: body.isActive ?? true,
    },
  });
  return ok({ offer }, 201);
});
