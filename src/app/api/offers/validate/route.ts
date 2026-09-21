import { z } from "zod";
import { db } from "@/lib/db";
import { ok, handle } from "@/lib/api-helpers";
import { cartLineSchema } from "@/lib/validation";
import { priceLines, evaluateOffer } from "@/lib/pricing";

const bodySchema = z.object({
  code: z.string().trim().min(1).max(32),
  items: z.array(cartLineSchema).min(1).max(50),
});

/** Check an offer code against a prospective cart. Server-computed. */
export const POST = handle(async (req: Request) => {
  const { code, items } = bodySchema.parse(await req.json());
  const priced = await priceLines(
    items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, addOns: i.addOns })),
  );
  const subtotal = priced.reduce((s, l) => s + l.lineTotalPaise, 0);
  const categoryIds = [
    ...new Set(
      (await db.menuItem.findMany({
        where: { id: { in: priced.map((l) => l.menuItemId) } },
        select: { categoryId: true },
      })).map((m) => m.categoryId),
    ),
  ];
  try {
    const result = await evaluateOffer(code, subtotal, categoryIds);
    return ok({
      valid: true,
      code: result.offerCode,
      discountPaise: result.discountPaise,
    });
  } catch (e) {
    return ok({ valid: false, message: e instanceof Error ? e.message : "Invalid code." });
  }
});
