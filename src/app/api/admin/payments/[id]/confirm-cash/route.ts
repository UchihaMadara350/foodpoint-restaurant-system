import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { settlePayment } from "@/lib/payments";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Admin confirms physical cash was received. Only then is the bill marked
 * paid and the table released — a customer's tap never settles cash alone.
 */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const payment = await db.payment.findUnique({ where: { id } });
  if (!payment) return err("Payment not found.", 404);
  if (payment.status !== "CASH_PENDING") {
    return err("This payment is not waiting for cash confirmation.", 409);
  }
  const result = await settlePayment(id, "cash");
  return ok({
    confirmed: true,
    already: result.already,
    fullySettled: result.already ? undefined : result.fullySettled,
  });
});
