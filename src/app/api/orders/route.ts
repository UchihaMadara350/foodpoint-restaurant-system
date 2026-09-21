import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { placeOrderSchema } from "@/lib/validation";
import { priceLines, evaluateOffer } from "@/lib/pricing";
import { nextSequence } from "@/lib/tokens";
import { getCustomerSession } from "@/lib/customer-session";
import { bpsOf } from "@/lib/money";

const bodySchema = placeOrderSchema.extend({
  mode: z.enum(["dinein", "takeaway"]),
});

/**
 * Place an order. Prices, totals and discounts are computed server-side.
 * Idempotent: repeating the same idempotencyKey returns the original order.
 */
export const POST = handle(async (req: Request) => {
  const body = bodySchema.parse(await req.json());

  // Idempotency — double-click protection.
  const existing = await db.order.findUnique({
    where: { idempotencyKey: body.idempotencyKey },
    include: { items: { include: { addOns: true } } },
  });
  if (existing)
    return ok({
      order: serialize(existing),
      deduped: true,
      attachedToSession: existing.type === "TAKEAWAY" && existing.tableSessionId != null,
    });

  let tableSessionId: string | null = null;
  let tableId: string | null = null;
  let attachedToSession = false;
  if (body.mode === "dinein") {
    const session = await getCustomerSession();
    if (!session) return err("No active table session. Please scan the table QR code.", 401);
    if (session.status !== "ACTIVE") {
      return err("The final bill has already been requested for this table.", 409);
    }
    tableSessionId = session.id;
    tableId = session.tableId;
  } else {
    // Takeaway ordered from the table: fold it into the table's single bill
    // instead of creating a second, separate bill. The order keeps its
    // TAKEAWAY type so both sides can label it. When the session is already
    // past ACTIVE (bill requested), fall back to a standalone takeaway order.
    const session = await getCustomerSession();
    if (session && session.status === "ACTIVE") {
      tableSessionId = session.id;
      tableId = session.tableId;
      attachedToSession = true;
    }
  }

  // Server-side pricing — the client never decides what things cost.
  const priced = await priceLines(
    body.items.map((i) => ({
      menuItemId: i.menuItemId,
      quantity: i.quantity,
      addOns: i.addOns,
    })),
  );
  const subtotal = priced.reduce((s, l) => s + l.lineTotalPaise, 0);

  // Offers: standalone takeaway applies now; session orders (dine-in and
  // table-attached takeaway) apply at the final bill.
  let discountPaise = 0;
  let offerId: string | null = null;
  if (body.mode === "takeaway" && !attachedToSession && body.offerCode) {
    const categoryIds = [
      ...new Set(
        (await db.menuItem.findMany({
          where: { id: { in: priced.map((l) => l.menuItemId) } },
          select: { categoryId: true },
        })).map((m) => m.categoryId),
      ),
    ];
    const offer = await evaluateOffer(body.offerCode, subtotal, categoryIds);
    discountPaise = offer.discountPaise;
    offerId = offer.offerId;
  }

  const settings = await db.restaurantSetting.findUnique({ where: { id: "default" } });
  const tax = bpsOf(subtotal - discountPaise, settings?.taxBps ?? 0);
  const total = subtotal - discountPaise + tax;

  const orderNumber = await nextSequence("order", "ORD");
  const order = await db.order.create({
    data: {
      orderNumber,
      type: body.mode === "dinein" ? "DINE_IN" : "TAKEAWAY",
      status: "RECEIVED",
      tableSessionId,
      tableId,
      customerName: body.customerName?.trim() || undefined,
      customerPhone: body.customerPhone?.trim() || undefined,
      customerEmail: body.customerEmail?.trim() || undefined,
      pickupTime: body.pickupTime || undefined,
      note: body.note?.trim() || "",
      idempotencyKey: body.idempotencyKey,
      subtotalPaise: subtotal,
      taxPaise: tax,
      discountPaise,
      totalPaise: total,
      items: {
        create: priced.map((l, idx) => ({
          menuItemId: l.menuItemId,
          name: l.name,
          unitPricePaise: l.unitPricePaise,
          quantity: l.quantity,
          note: body.items[idx]?.note?.trim() || "",
          lineTotalPaise: l.lineTotalPaise,
          addOns: {
            create: l.addOns.map((a) => ({
              addOnId: a.addOnId,
              name: a.name,
              pricePaise: a.pricePaise,
              quantity: a.quantity,
            })),
          },
        })),
      },
    },
    include: { items: { include: { addOns: true } } },
  });

  if (offerId) {
    await db.offerUsage.create({
      data: { offerId, orderId: order.id, discountPaise },
    });
  }

  return ok({ order: serialize(order), deduped: false, attachedToSession }, 201);
});

// Customer: list orders for the current table session.
export const GET = handle(async () => {
  const session = await getCustomerSession();
  if (!session) return err("No active table session.", 401);
  const orders = await db.order.findMany({
    where: { tableSessionId: session.id },
    orderBy: { createdAt: "desc" },
    include: { items: { include: { addOns: true } } },
  });
  return ok({ orders: orders.map(serialize) });
});

function serialize(o: {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  createdAt: Date;
  items: {
    name: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
    note: string;
    addOns: { name: string; quantity: number; pricePaise: number }[];
  }[];
}) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    type: o.type,
    status: o.status,
    subtotalPaise: o.subtotalPaise,
    taxPaise: o.taxPaise,
    discountPaise: o.discountPaise,
    totalPaise: o.totalPaise,
    createdAt: o.createdAt,
    items: o.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      lineTotalPaise: i.lineTotalPaise,
      note: i.note,
      addOns: i.addOns,
    })),
  };
}
