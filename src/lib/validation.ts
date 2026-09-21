import { z } from "zod";

export const cartLineSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  note: z.string().max(500).optional().default(""),
  addOns: z
    .array(
      z.object({
        addOnId: z.string().min(1),
        quantity: z.number().int().min(1).max(50).default(1),
      }),
    )
    .max(20)
    .optional()
    .default([]),
});

export const placeOrderSchema = z.object({
  idempotencyKey: z.string().uuid(),
  items: z.array(cartLineSchema).min(1).max(50),
  offerCode: z.string().max(32).optional(),
  customerName: z.string().max(80).optional(),
  customerPhone: z.string().max(20).optional(),
  customerEmail: z.string().email().max(120).optional().or(z.literal("")),
  pickupTime: z.string().max(20).optional(),
  note: z.string().max(500).optional(),
});

export const reservationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  email: z.string().email().max(120).optional().or(z.literal("")),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  guests: z.number().int().min(1).max(100),
  specialRequest: z.string().max(500).optional().default(""),
});

export const paymentInitSchema = z.object({
  method: z.enum(["ONLINE", "CASH", "MIXED"]),
  onlinePaise: z.number().int().min(0).optional().default(0),
  cashPaise: z.number().int().min(0).optional().default(0),
  idempotencyKey: z.string().uuid(),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(2000).optional().default(""),
  categoryId: z.string().min(1),
  pricePaise: z.number().int().min(0).max(100_000_00),
  imageUrl: z.string().max(2000).optional().default(""),
  isAvailable: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isChefsPick: z.boolean().optional().default(false),
  tags: z.array(z.string().max(30)).max(10).optional().default([]),
  addOns: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().trim().min(1).max(80),
        pricePaise: z.number().int().min(0).max(100_000_00),
        isAvailable: z.boolean().optional().default(true),
      }),
    )
    .max(20)
    .optional()
    .default([]),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional(),
});

export const tableSchema = z.object({
  number: z.string().trim().min(1).max(10),
  capacity: z.number().int().min(1).max(50),
  status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED", "MAINTENANCE"]).optional(),
  isActive: z.boolean().optional(),
});

export const offerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(32),
  type: z.enum(["PERCENT", "FLAT"]),
  valueBps: z.number().int().min(0).max(10000).optional().default(0),
  valuePaise: z.number().int().min(0).optional().default(0),
  categoryId: z.string().optional().nullable(),
  minOrderPaise: z.number().int().min(0).optional().default(0),
  maxDiscountPaise: z.number().int().min(0).optional().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  isActive: z.boolean().optional().default(true),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: z.string().max(200).optional().default(""),
  phone: z.string().max(30).optional().default(""),
  email: z.string().email().max(120).optional().or(z.literal("")).default(""),
  address: z.string().max(500).optional().default(""),
  logoUrl: z.string().max(2000).optional().default(""),
  taxBps: z.number().int().min(0).max(5000),
  serviceChargeBps: z.number().int().min(0).max(5000),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
  bookingSlotMinutes: z.number().int().min(15).max(240),
  bookingMaxGuests: z.number().int().min(1).max(200),
  bookingAdvanceDays: z.number().int().min(1).max(90),
});
