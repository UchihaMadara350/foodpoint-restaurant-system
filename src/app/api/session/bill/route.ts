import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { getCustomerSession } from "@/lib/customer-session";
import { evaluateOffer } from "@/lib/pricing";
import { nextSequence } from "@/lib/tokens";
import { bpsOf } from "@/lib/money";

async function buildBillPreview(sessionId: string, offerCode?: string | null) {
  const orders = await db.order.findMany({
    where: { tableSessionId: sessionId, status: { not: "CANCELLED" } },
    include: { items: { include: { menuItem: { select: { categoryId: true } }, addOns: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (orders.length === 0) return null;

  const subtotal = orders.reduce((s, o) => s + o.subtotalPaise, 0);
  const categoryIds = [
    ...new Set(orders.flatMap((o) => o.items.map((i) => i.menuItem.categoryId))),
  ];
  const offer = await evaluateOffer(offerCode, subtotal, categoryIds);
  const settings = await db.restaurantSetting.findUnique({ where: { id: "default" } });
  const taxable = subtotal - offer.discountPaise;
  const tax = bpsOf(taxable, settings?.taxBps ?? 0);
  const serviceCharge = bpsOf(taxable, settings?.serviceChargeBps ?? 0);

  return {
    orders: orders.map((o) => ({
      orderNumber: o.orderNumber,
      type: o.type,
      status: o.status,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
        lineTotalPaise: i.lineTotalPaise,
        addOns: i.addOns.map((a) => ({
          name: a.name,
          quantity: a.quantity,
          pricePaise: a.pricePaise,
        })),
      })),
      subtotalPaise: o.subtotalPaise,
    })),
    subtotalPaise: subtotal,
    discountPaise: offer.discountPaise,
    offerCode: offer.offerCode,
    taxPaise: tax,
    serviceChargePaise: serviceCharge,
    totalPaise: taxable + tax + serviceCharge,
  };
}

// Live bill preview — always recomputed server-side from the orders.
export const GET = handle(async () => {
  const session = await getCustomerSession();
  if (!session) return err("No active table session.", 401);
  const preview = await buildBillPreview(session.id);
  if (!preview) return ok({ bill: null });
  const existing = await db.bill.findUnique({
    where: { tableSessionId: session.id },
  });
  return ok({
    bill: {
      ...preview,
      billNumber: existing?.billNumber ?? null,
      status: existing?.status ?? "OPEN",
    },
  });
});

const requestSchema = z.object({ offerCode: z.string().max(32).optional() });

// Request the final bill: freeze the bill, move session to BILL_REQUESTED.
export const POST = handle(async (req: Request) => {
  const { offerCode } = requestSchema.parse(await req.json());
  const session = await getCustomerSession();
  if (!session) return err("No active table session.", 401);
  if (session.status !== "ACTIVE") {
    return err("The final bill has already been requested.", 409);
  }

  // Idempotent — one bill per session.
  const existing = await db.bill.findUnique({
    where: { tableSessionId: session.id },
    include: { tableSession: { include: { table: true } } },
  });
  if (existing) return ok({ bill: serializeBill(existing) });

  const preview = await buildBillPreview(session.id, offerCode);
  if (!preview) return err("There are no orders on this table yet.", 400);

  const billNumber = await nextSequence("bill", "BILL");
  const bill = await db.$transaction(async (tx) => {
    const created = await tx.bill.create({
      data: {
        billNumber,
        tableSessionId: session.id,
        status: "FINAL_REQUESTED",
        subtotalPaise: preview.subtotalPaise,
        taxPaise: preview.taxPaise,
        serviceChargePaise: preview.serviceChargePaise,
        discountPaise: preview.discountPaise,
        offerId: preview.offerCode
          ? (await tx.offer.findUnique({ where: { code: preview.offerCode } }))?.id
          : null,
        offerCode: preview.offerCode,
        totalPaise: preview.totalPaise,
        // keep orders untouched — history is preserved
      },
      include: { tableSession: { include: { table: true } } },
    });
    await tx.tableSession.update({
      where: { id: session.id },
      data: { status: "BILL_REQUESTED" },
    });
    return created;
  });

  if (bill.offerId) {
    await db.offerUsage.create({
      data: { offerId: bill.offerId, billId: bill.id, discountPaise: bill.discountPaise },
    });
  }

  return ok({ bill: serializeBill(bill) }, 201);
});

function serializeBill(b: {
  id: string;
  billNumber: string;
  status: string;
  subtotalPaise: number;
  taxPaise: number;
  serviceChargePaise: number;
  discountPaise: number;
  offerCode: string | null;
  totalPaise: number;
  tableSession: { table: { number: string } };
}) {
  return {
    id: b.id,
    billNumber: b.billNumber,
    status: b.status,
    tableNumber: b.tableSession.table.number,
    subtotalPaise: b.subtotalPaise,
    taxPaise: b.taxPaise,
    serviceChargePaise: b.serviceChargePaise,
    discountPaise: b.discountPaise,
    offerCode: b.offerCode,
    totalPaise: b.totalPaise,
  };
}

export { buildBillPreview };
