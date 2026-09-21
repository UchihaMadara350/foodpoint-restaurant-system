import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { paymentInitSchema } from "@/lib/validation";
import { getCustomerSession } from "@/lib/customer-session";
import { nextSequence } from "@/lib/tokens";
import { getRazorpay, isRazorpayConfigured, RazorpayNotConfigured } from "@/lib/razorpay";

const bodySchema = paymentInitSchema.extend({
  billId: z.string().optional(),
  orderId: z.string().optional(),
});

/** Rebuild the Razorpay checkout context for a resumed (deduped) payment. */
function razorpayResume(p: {
  razorpayOrderId: string | null;
  method: string;
  onlinePaise: number;
}) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!p.razorpayOrderId || p.method === "CASH" || !keyId || !keySecret) {
    return null;
  }
  return {
    orderId: p.razorpayOrderId,
    amountPaise: p.onlinePaise,
    currency: "INR",
    keyId,
    testMode: keyId.startsWith("rzp_test_"),
  };
}

/**
 * Start a payment. The server recomputes what is owed and validates that
 * online + cash === total exactly. Never trusts client totals.
 */
export const POST = handle(async (req: Request) => {
  const body = bodySchema.parse(await req.json());
  if ((body.billId ? 1 : 0) + (body.orderId ? 1 : 0) !== 1) {
    return err("Provide exactly one of billId or orderId.", 400);
  }

  // Idempotency — same key returns the original payment attempt.
  const dup = await db.payment.findUnique({
    where: { idempotencyKey: body.idempotencyKey },
  });
  if (dup) {
    return ok({
      payment: serialize(dup),
      deduped: true,
      razorpay: razorpayResume(dup),
      onlineConfigured: isRazorpayConfigured(),
    });
  }

  let totalPaise: number;
  let billId: string | null = null;
  let orderId: string | null = null;

  if (body.billId) {
    // Dine-in: the bill must belong to the caller's live session.
    const session = await getCustomerSession();
    if (!session) return err("No active table session.", 401);
    const bill = await db.bill.findFirst({
      where: { id: body.billId, tableSessionId: session.id },
    });
    if (!bill) return err("Bill not found.", 404);
    if (bill.status === "PAID") return err("This bill is already paid.", 409);
    if (!["FINAL_REQUESTED", "PAYMENT_PENDING"].includes(bill.status)) {
      return err("This bill is not ready for payment.", 409);
    }
    // No double-payment: an unfinished payment already exists → resume it.
    const pending = await db.payment.findFirst({
      where: {
        billId: bill.id,
        status: { in: ["PENDING", "CASH_PENDING"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (pending) {
      return ok({
        payment: serialize(pending),
        deduped: true,
        razorpay: razorpayResume(pending),
        onlineConfigured: isRazorpayConfigured(),
      });
    }
    totalPaise = bill.totalPaise;
    billId = bill.id;
  } else {
    const order = await db.order.findUnique({ where: { id: body.orderId! } });
    if (!order || order.type !== "TAKEAWAY") return err("Order not found.", 404);
    if (order.paymentStatus === "PAID") return err("This order is already paid.", 409);
    const pending = await db.payment.findFirst({
      where: { orderId: order.id, status: { in: ["PENDING", "CASH_PENDING"] } },
      orderBy: { createdAt: "desc" },
    });
    if (pending) {
      return ok({
        payment: serialize(pending),
        deduped: true,
        razorpay: razorpayResume(pending),
        onlineConfigured: isRazorpayConfigured(),
      });
    }
    totalPaise = order.totalPaise;
    orderId = order.id;
  }

  // ── Amount validation: online + cash must equal the total exactly ──
  const online = body.onlinePaise;
  const cash = body.cashPaise;
  const valid =
    body.method === "ONLINE"
      ? online === totalPaise && cash === 0
      : body.method === "CASH"
        ? cash === totalPaise && online === 0
        : online > 0 && cash > 0 && online + cash === totalPaise;
  if (!valid) {
    return err(
      "Payment amounts don't add up to the bill total. Online + cash must equal the total exactly.",
      400,
    );
  }

  const reference = await nextSequence("payment", "PAY");
  const status = body.method === "CASH" ? "CASH_PENDING" : "PENDING";

  // Online / mixed-online leg goes through Razorpay.
  let razorpayOrderId: string | null = null;
  let keyId: string | null = null;
  let testMode = false;
  if (body.method !== "CASH") {
    try {
      const rzp = getRazorpay();
      const rzpOrder = await rzp.orders.create({
        amount: online,
        currency: "INR",
        receipt: reference,
        notes: { billId: billId ?? "", orderId: orderId ?? "" },
      });
      razorpayOrderId = rzpOrder.id as string;
      keyId = process.env.RAZORPAY_KEY_ID!;
      testMode = keyId.startsWith("rzp_test_");
    } catch (e) {
      if (e instanceof RazorpayNotConfigured) {
        return err(
          "Online payments aren't configured for this restaurant yet. Please pay by cash.",
          503,
        );
      }
      throw e;
    }
  }

  const payment = await db.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        reference,
        billId,
        orderId,
        method: body.method,
        onlinePaise: online,
        cashPaise: cash,
        amountPaise: totalPaise,
        status,
        razorpayOrderId,
        idempotencyKey: body.idempotencyKey,
      },
    });
    if (billId) {
      await tx.bill.update({
        where: { id: billId },
        data: { status: "PAYMENT_PENDING" },
      });
      const b = await tx.bill.findUniqueOrThrow({ where: { id: billId } });
      await tx.tableSession.update({
        where: { id: b.tableSessionId },
        data: { status: "PAYMENT_PENDING" },
      });
    }
    return p;
  });

  return ok(
    {
      payment: serialize(payment),
      deduped: false,
      razorpay:
        razorpayOrderId && keyId
          ? {
              orderId: razorpayOrderId,
              amountPaise: online,
              currency: "INR",
              keyId,
              testMode,
            }
          : null,
      onlineConfigured: isRazorpayConfigured(),
    },
    201,
  );
});

function serialize(p: {
  id: string;
  reference: string;
  method: string;
  onlinePaise: number;
  cashPaise: number;
  amountPaise: number;
  status: string;
  razorpayOrderId: string | null;
}) {
  return {
    id: p.id,
    reference: p.reference,
    method: p.method,
    onlinePaise: p.onlinePaise,
    cashPaise: p.cashPaise,
    amountPaise: p.amountPaise,
    status: p.status,
    razorpayOrderId: p.razorpayOrderId,
  };
}
