import { db } from "./db";
import { bpsOf } from "./money";
import { badRequest } from "./api-helpers";

export interface BillLineInput {
  menuItemId: string;
  quantity: number;
  addOns?: { addOnId: string; quantity: number }[];
}

export interface PricedLine {
  menuItemId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  note: string;
  addOns: { addOnId: string; name: string; pricePaise: number; quantity: number }[];
  lineTotalPaise: number;
}

export interface PricedBill {
  lines: PricedLine[];
  subtotalPaise: number;
  taxPaise: number;
  serviceChargePaise: number;
  discountPaise: number;
  offerId: string | null;
  offerCode: string | null;
  totalPaise: number;
}

async function getSettings() {
  return db.restaurantSetting.findUnique({ where: { id: "default" } });
}

/**
 * Server-side pricing — the ONLY place totals are computed.
 * Prices come from the database, never from the client.
 */
export async function priceLines(lines: BillLineInput[]): Promise<PricedLine[]> {
  const priced: PricedLine[] = [];
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      throw badRequest(`Invalid quantity for item ${line.menuItemId}`);
    }
    const item = await db.menuItem.findUnique({
      where: { id: line.menuItemId },
      include: { addOns: true },
    });
    if (!item || !item.isAvailable) {
      throw badRequest(`Menu item unavailable: ${line.menuItemId}`);
    }
    const pricedAddOns: PricedLine["addOns"] = [];
    for (const a of line.addOns ?? []) {
      const addOn = item.addOns.find((x) => x.id === a.addOnId);
      if (!addOn || !addOn.isAvailable) {
        throw badRequest(`Add-on unavailable: ${a.addOnId}`);
      }
      const qty = Math.max(1, Math.min(50, Math.floor(a.quantity || 1)));
      pricedAddOns.push({
        addOnId: addOn.id,
        name: addOn.name,
        pricePaise: addOn.pricePaise,
        quantity: qty,
      });
    }
    const addOnsTotal = pricedAddOns.reduce(
      (s, a) => s + a.pricePaise * a.quantity,
      0,
    );
    priced.push({
      menuItemId: item.id,
      name: item.name,
      unitPricePaise: item.pricePaise,
      quantity: line.quantity,
      note: "",
      addOns: pricedAddOns,
      lineTotalPaise: item.pricePaise * line.quantity + addOnsTotal,
    });
  }
  return priced;
}

export interface OfferEvaluation {
  offerId: string | null;
  offerCode: string | null;
  discountPaise: number;
}

/** Validate an offer code against the DB and compute the discount. */
export async function evaluateOffer(
  code: string | null | undefined,
  subtotalPaise: number,
  categoryIds: string[],
): Promise<OfferEvaluation> {
  const none: OfferEvaluation = { offerId: null, offerCode: null, discountPaise: 0 };
  if (!code) return none;
  const now = new Date();
  const offer = await db.offer.findFirst({
    where: { code: code.trim().toUpperCase(), isActive: true },
  });
  if (!offer) throw badRequest("Invalid offer code.");
  if (offer.startsAt > now || offer.endsAt < now) {
    throw badRequest("This offer is not active right now.");
  }
  if (subtotalPaise < offer.minOrderPaise) {
    throw badRequest(
      `This offer needs a minimum order of ₹${(offer.minOrderPaise / 100).toFixed(0)}.`,
    );
  }
  if (offer.categoryId && !categoryIds.includes(offer.categoryId)) {
    throw badRequest("This offer doesn't apply to items in your order.");
  }
  let discount =
    offer.type === "PERCENT"
      ? bpsOf(subtotalPaise, offer.valueBps)
      : offer.valuePaise;
  if (offer.maxDiscountPaise != null) {
    discount = Math.min(discount, offer.maxDiscountPaise);
  }
  discount = Math.min(discount, subtotalPaise);
  return { offerId: offer.id, offerCode: offer.code, discountPaise: discount };
}

/** Full bill computation: lines → subtotal → discount → tax → service charge. */
export async function computeBill(
  lines: BillLineInput[],
  offerCode?: string | null,
): Promise<PricedBill> {
  const priced = await priceLines(lines);
  const subtotal = priced.reduce((s, l) => s + l.lineTotalPaise, 0);
  const categoryIds = [
    ...new Set(
      (
        await db.menuItem.findMany({
          where: { id: { in: priced.map((l) => l.menuItemId) } },
          select: { id: true, categoryId: true },
        })
      ).map((m) => m.categoryId),
    ),
  ];
  const offer = await evaluateOffer(offerCode, subtotal, categoryIds);
  const settings = await getSettings();
  const taxBps = settings?.taxBps ?? 0;
  const serviceChargeBps = settings?.serviceChargeBps ?? 0;
  const taxable = subtotal - offer.discountPaise;
  const tax = bpsOf(taxable, taxBps);
  const serviceCharge = bpsOf(taxable, serviceChargeBps);
  return {
    lines: priced,
    subtotalPaise: subtotal,
    taxPaise: tax,
    serviceChargePaise: serviceCharge,
    discountPaise: offer.discountPaise,
    offerId: offer.offerId,
    offerCode: offer.offerCode,
    totalPaise: taxable + tax + serviceCharge,
  };
}
