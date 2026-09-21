// Shared customer-side types mirroring the API contracts.

export interface ApiMenuAddOn {
  id: string;
  name: string;
  pricePaise: number;
}

export interface SessionOrderItemAddOn {
  name: string;
  quantity: number;
  pricePaise: number;
}

export interface SessionOrderItem {
  name: string;
  quantity: number;
  lineTotalPaise: number;
  addOns: SessionOrderItemAddOn[];
}

export interface SessionOrder {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  totalPaise: number;
  createdAt: string;
  items: SessionOrderItem[];
}

export interface SessionBillSummary {
  id: string;
  billNumber: string;
  status: string;
  totalPaise: number;
}

export interface TableSession {
  id: string;
  tableNumber: string;
  status: string;
  startedAt: string;
  orderCount: number;
  subtotalPaise: number;
  orders: SessionOrder[];
  bill: SessionBillSummary | null;
}

export interface BillPreviewItem {
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  addOns: SessionOrderItemAddOn[];
}

export interface BillPreviewOrder {
  orderNumber: string;
  type: string;
  status: string;
  createdAt: string;
  items: BillPreviewItem[];
  subtotalPaise: number;
}

export interface BillPreview {
  orders: BillPreviewOrder[];
  subtotalPaise: number;
  discountPaise: number;
  offerCode: string | null;
  taxPaise: number;
  serviceChargePaise: number;
  totalPaise: number;
  billNumber: string | null;
  status: string; // "OPEN" when no final bill yet
  // Present once the final bill has been requested:
  id?: string;
  tableNumber?: string;
}

export interface PlacedOrderItem {
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  note: string;
  addOns: { name: string; quantity: number; pricePaise: number }[];
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  createdAt: string;
  items: PlacedOrderItem[];
}

/** Stored in sessionStorage while a payment is in flight. */
export interface PendingPayment {
  /** Present when a payment record was created; absent when online setup failed before init. */
  paymentId?: string;
  kind: "bill" | "takeaway";
  billId?: string;
  orderId?: string;
  billNumber?: string;
  orderNumber?: string;
  totalPaise: number;
  onlinePaise: number;
  cashPaise: number;
  razorpay?: {
    orderId: string;
    amountPaise: number;
    currency: string;
    keyId: string;
    /** True when the key is a Razorpay test key — no real money moves. */
    testMode: boolean;
  };
}
