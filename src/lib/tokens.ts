import { randomBytes } from "crypto";
import type { PrismaClient } from "@prisma/client";
import { db } from "./db";

/** Cryptographically secure random token (hex). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

/** URL-safe slug from a name, with a short random suffix to avoid collisions. */
export function slugify(name: string): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "item";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

type SequenceClient = Pick<PrismaClient, "sequence">;

/**
 * Monotonic human-readable numbers: ORD-1001, BILL-1001, PAY-5001, RSV-3001…
 * Pass a transaction client when strict ordering matters.
 */
export async function nextSequence(
  name: string,
  prefix: string,
  client: SequenceClient = db,
): Promise<string> {
  const seq = await client.sequence.upsert({
    where: { name },
    create: { name },
    update: {},
  });
  const value = seq.nextVal;
  await client.sequence.update({
    where: { name },
    data: { nextVal: value + 1 },
  });
  return `${prefix}-${value}`;
}
