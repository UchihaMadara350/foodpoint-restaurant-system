// Canonical status values. Stored as String in the DB (SQLite ↔ Postgres
// portable); these unions are the single source of truth in code.

export const TABLE_STATUSES = [
  "AVAILABLE",
  "OCCUPIED",
  "RESERVED",
  "MAINTENANCE",
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const SESSION_STATUSES = [
  "ACTIVE",
  "BILL_REQUESTED",
  "PAYMENT_PENDING",
  "CLOSED",
  "CLEARED",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ACTIVE_SESSION_STATUSES: SessionStatus[] = [
  "ACTIVE",
  "BILL_REQUESTED",
  "PAYMENT_PENDING",
];

export const ORDER_TYPES = ["DINE_IN", "TAKEAWAY"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = ["RECEIVED", "SERVED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const BILL_STATUSES = [
  "OPEN",
  "FINAL_REQUESTED",
  "PAYMENT_PENDING",
  "PAID",
  "CANCELLED",
] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

export const PAYMENT_METHODS = ["ONLINE", "CASH", "MIXED"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "PENDING",
  "SUCCESS",
  "CASH_PENDING",
  "CASH_CONFIRMED",
  "FAILED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const RESERVATION_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const OFFER_TYPES = ["PERCENT", "FLAT"] as const;
export type OfferType = (typeof OFFER_TYPES)[number];
