import { db } from "./db";
import { clearCustomerSessionCookie } from "./customer-session";

/**
 * Settle a payment after its money is confirmed.
 * kind: "online" (Razorpay verified) or "cash" (admin confirmed).
 *
 * Dine-in bill lifecycle:
 *   ONLINE: PENDING → SUCCESS → bill PAID → session CLOSED → table AVAILABLE
 *   CASH:   PENDING → CASH_PENDING →(admin)→ CASH_CONFIRMED → bill PAID …
 *   MIXED:  PENDING →(online ok)→ CASH_PENDING →(admin)→ SUCCESS → bill PAID …
 */
export async function settlePayment(
  paymentId: string,
  kind: "online" | "cash",
  razorpay?: { orderId: string; paymentId: string },
) {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        bill: { include: { tableSession: true } },
        order: true,
      },
    });
    if (!payment) throw new Error("Payment not found.");
    if (payment.status === "SUCCESS" || payment.status === "CASH_CONFIRMED") {
      return { already: true as const, payment };
    }

    let nextStatus = payment.status;
    if (kind === "online") {
      if (payment.method === "ONLINE") nextStatus = "SUCCESS";
      else if (payment.method === "MIXED") nextStatus = "CASH_PENDING";
      else throw new Error("Online settlement for a cash payment.");
    } else {
      if (payment.status !== "CASH_PENDING") {
        throw new Error("Cash is not pending for this payment.");
      }
      nextStatus = payment.method === "MIXED" ? "SUCCESS" : "CASH_CONFIRMED";
    }

    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: nextStatus,
        ...(razorpay
          ? {
              razorpayOrderId: razorpay.orderId,
              razorpayPaymentId: razorpay.paymentId,
            }
          : {}),
      },
    });

    const fullySettled = nextStatus === "SUCCESS" || nextStatus === "CASH_CONFIRMED";

    if (payment.bill && fullySettled) {
      await tx.bill.update({
        where: { id: payment.bill.id },
        data: { status: "PAID", paidAt: new Date() },
      });
      await tx.tableSession.update({
        where: { id: payment.bill.tableSessionId },
        data: { status: "CLOSED", closedAt: new Date(), activeLock: null },
      });
      await tx.diningTable.update({
        where: { id: payment.bill.tableSession.tableId },
        data: { status: "AVAILABLE" },
      });
    } else if (payment.bill && kind === "online" && payment.method === "MIXED") {
      // Online leg done; still waiting on the cash leg.
      await tx.bill.update({
        where: { id: payment.bill.id },
        data: { status: "PAYMENT_PENDING" },
      });
      await tx.tableSession.update({
        where: { id: payment.bill.tableSessionId },
        data: { status: "PAYMENT_PENDING" },
      });
    }

    if (payment.order && fullySettled) {
      await tx.order.update({
        where: { id: payment.order.id },
        data: { paymentStatus: "PAID" },
      });
    }

    return { already: false as const, payment: updated, fullySettled };
  });
}

/** Clear the customer's session cookie after THEIR device completes payment. */
export async function clearSessionCookieIfSet() {
  await clearCustomerSessionCookie();
}
