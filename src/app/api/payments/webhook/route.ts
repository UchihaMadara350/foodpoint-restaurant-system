import { db } from "@/lib/db";
import { ok, err } from "@/lib/api-helpers";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { settlePayment } from "@/lib/payments";

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) {
    return err("Bad signature.", 401);
  }

  let event: { event?: string; payload?: { payment?: { entity?: { order_id?: string; id?: string } } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return err("Bad payload.", 400);
  }

  // Reconcile captures even if the browser never called /verify.
  if (event.event === "payment.captured" || event.event === "payment.authorized") {
    const entity = event.payload?.payment?.entity;
    const orderId = entity?.order_id;
    const paymentId = entity?.id;
    if (orderId && paymentId) {
      const ours = await db.payment.findFirst({
        where: { razorpayOrderId: orderId, status: "PENDING" },
      });
      if (ours) {
        await settlePayment(ours.id, "online", { orderId, paymentId });
      }
    }
  }

  return ok({ received: true });
}
