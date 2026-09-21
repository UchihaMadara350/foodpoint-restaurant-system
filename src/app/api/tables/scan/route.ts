import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { randomToken } from "@/lib/tokens";
import { setCustomerSessionCookie } from "@/lib/customer-session";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

const scanSchema = z.object({ qrToken: z.string().min(8).max(128) });

/**
 * QR scan → validate token → server-side lock → create or resume session.
 * The QR token only *initiates*; the session cookie owns the session.
 */
export const POST = handle(async (req: Request) => {
  const { qrToken } = scanSchema.parse(await req.json());

  const table = await db.diningTable.findFirst({
    where: { qrToken, isActive: true },
  });
  if (!table) return err("This QR code is not valid. Please ask staff for help.", 404);
  if (table.status === "MAINTENANCE") {
    return err(`Table ${table.number} is temporarily unavailable.`, 409);
  }

  // If this device already owns the active session, just resume it.
  const { cookies } = await import("next/headers");
  const { CUSTOMER_SESSION_COOKIE } = await import("@/lib/customer-session");
  const existingToken = (await cookies()).get(CUSTOMER_SESSION_COOKIE)?.value;
  if (existingToken) {
    const own = await db.tableSession.findFirst({
      where: {
        sessionToken: existingToken,
        tableId: table.id,
        status: { in: [...ACTIVE_SESSION_STATUSES] },
      },
      include: { table: true },
    });
    if (own) {
      return ok({
        status: "resumed",
        tableNumber: own.table.number,
        sessionId: own.id,
        startedAt: own.startedAt,
      });
    }
  }

  // Server-side lock: exactly one active session per table. The transactional
  // check gives a friendly 409; the @@unique([tableId, activeLock]) index is
  // the real enforcement under concurrency (P2002 → also 409).
  let result;
  try {
    result = await db.$transaction(async (tx) => {
      const clash = await tx.tableSession.findFirst({
        where: {
          tableId: table.id,
          status: { in: [...ACTIVE_SESSION_STATUSES] },
        },
        select: { id: true },
      });
      if (clash) return { occupied: true as const };

      const session = await tx.tableSession.create({
        data: {
          tableId: table.id,
          sessionToken: randomToken(),
          activeLock: "ACTIVE",
          status: "ACTIVE",
        },
        include: { table: true },
      });
      await tx.diningTable.update({
        where: { id: table.id },
        data: { status: "OCCUPIED" },
      });
      return { occupied: false as const, session };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      result = { occupied: true as const };
    } else {
      throw e;
    }
  }

  if (result.occupied) {
    return err(
      `Table ${table.number} is already in use. Please ask restaurant staff for assistance.`,
      409,
    );
  }

  await setCustomerSessionCookie(result.session.sessionToken);
  return ok({
    status: "created",
    tableNumber: result.session.table.number,
    sessionId: result.session.id,
    startedAt: result.session.startedAt,
  });
});
