import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { verifyRazorpaySignature, getRazorpay } from "@/lib/razorpay";
import { settlePayment, clearSessionCookieIfSet } from "@/lib/payments";

const bodySchema = z.object({
  paymentId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

/** Reject if the promise doesn't settle within ms. The loser keeps running
 *  in the background, but the caller stops waiting for it. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Verify an online payment. The frontend's "success" callback means nothing
 * until the signature checks out on the server.
 */
export const POST = handle(async (req: Request) => {
  const body = bodySchema.parse(await req.json());

  const payment = await db.payment.findUnique({
    where: { id: body.paymentId },
    include: { bill: { include: { tableSession: { include: { table: true } } } }, order: true },
  });
  if (!payment) return err("Payment not found.", 404);
  if (payment.status === "SUCCESS" || payment.status === "CASH_CONFIRMED") {
    return ok({ verified: true, already: true, paymentId: payment.id });
  }
  if (payment.method === "CASH") return err("This is a cash payment.", 400);
  if (payment.razorpayOrderId !== body.razorpayOrderId) {
    return err("Payment session mismatch.", 400);
  }

  // 1. Cryptographic signature check — the real proof.
  const signatureOk = verifyRazorpaySignature(
    body.razorpayOrderId,
    body.razorpayPaymentId,
    body.razorpaySignature,
  );
  if (!signatureOk) {
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", razorpayPaymentId: body.razorpayPaymentId },
    });
    return err("Payment verification failed. No money was captured for this order.", 400);
  }

  // 2. Belt & braces: confirm with Razorpay that the payment was captured.
  // Bounded by a timeout so a hanging upstream call can't stall verification
  // forever — the cryptographic signature above is the real proof.
  try {
    const rzp = getRazorpay();
    const fetched = (await withTimeout(
      rzp.payments.fetch(body.razorpayPaymentId),
      15000,
    )) as {
      status?: string;
    };
    if (fetched.status !== "captured" && fetched.status !== "authorized") {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", razorpayPaymentId: body.razorpayPaymentId },
      });
      return err("Razorpay did not capture this payment.", 400);
    }
  } catch (e) {
    console.error("[payments] razorpay fetch failed", e);
    // Signature already verified — proceed; webhook will reconcile if needed.
  }

  const result = await settlePayment(
    payment.id,
    "online",
    { orderId: body.razorpayOrderId, paymentId: body.razorpayPaymentId },
  );

  // Release the customer's session cookie only once the money is fully
  // settled. For mixed payments the cash leg is still pending admin
  // confirmation at this point, so the device must keep its session to
  // watch the bill — clearing the cookie here would orphan it.
  const settled = await db.payment.findUnique({
    where: { id: payment.id },
    include: { bill: true, order: true },
  });
  const fullyPaid =
    settled?.bill?.status === "PAID" || settled?.order?.paymentStatus === "PAID";
  if (fullyPaid) await clearSessionCookieIfSet();

  return ok({
    verified: true,
    already: result.already,
    paymentId: payment.id,
    status: settled?.status,
    fullySettled: result.already ? undefined : result.fullySettled,
    reference: settled?.reference,
    amountPaise: settled?.amountPaise,
    method: settled?.method,
    tableNumber: payment.bill?.tableSession.table.number ?? null,
    billNumber: payment.bill?.billNumber ?? null,
    orderNumber: payment.order?.orderNumber ?? null,
  });
});
