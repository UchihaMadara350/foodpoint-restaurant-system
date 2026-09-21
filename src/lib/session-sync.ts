import { db } from "@/lib/db";

/**
 * Change signature for a customer table session.
 * Covers everything the customer sees: session status, every order's
 * id/status, and the bill's id/status. Any admin or customer mutation that
 * affects the session bumps one of the underlying `updatedAt` fields, so a
 * changed signature means "refetch", and an unchanged one means the client
 * can skip the reload entirely.
 */
export async function sessionSignature(sessionId: string): Promise<string> {
  const [session, orders, bill] = await Promise.all([
    db.tableSession.findUnique({
      where: { id: sessionId },
      select: { status: true, updatedAt: true },
    }),
    db.order.findMany({
      where: { tableSessionId: sessionId },
      select: { id: true, status: true, updatedAt: true },
      orderBy: { id: "asc" },
    }),
    db.bill.findUnique({
      where: { tableSessionId: sessionId },
      select: { id: true, status: true, updatedAt: true },
    }),
  ]);
  if (!session) return "none";
  const parts = [
    `s:${session.status}:${session.updatedAt.getTime()}`,
    `o:${orders
      .map((o) => `${o.id}:${o.status}:${o.updatedAt.getTime()}`)
      .join(",")}`,
    bill
      ? `b:${bill.id}:${bill.status}:${bill.updatedAt.getTime()}`
      : "b:-",
  ];
  return parts.join("|");
}
