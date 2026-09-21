import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { tableSchema } from "@/lib/validation";
import { randomToken } from "@/lib/tokens";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

export const GET = handle(async () => {
  await requireAdmin();
  const tables = await db.diningTable.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      sessions: {
        where: { status: { in: [...ACTIVE_SESSION_STATUSES] } },
        include: {
          orders: { select: { totalPaise: true, status: true } },
          bill: { select: { billNumber: true, status: true, totalPaise: true } },
        },
        take: 1,
      },
    },
  });
  return ok({
    tables: tables.map((t) => {
      const s = t.sessions[0] ?? null;
      return {
        id: t.id,
        number: t.number,
        capacity: t.capacity,
        status: t.status,
        isActive: t.isActive,
        qrTokenVersion: t.qrTokenVersion,
        session: s
          ? {
              id: s.id,
              status: s.status,
              startedAt: s.startedAt,
              customerName: s.customerName,
              orderCount: s.orders.length,
              totalPaise: s.orders
                .filter((o) => o.status !== "CANCELLED")
                .reduce((sum, o) => sum + o.totalPaise, 0),
              bill: s.bill,
            }
          : null,
      };
    }),
  });
});

export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const body = tableSchema.parse(await req.json());
  const clash = await db.diningTable.findUnique({ where: { number: body.number } });
  if (clash) return err(`Table ${body.number} already exists.`, 409);
  const count = await db.diningTable.count();
  const table = await db.diningTable.create({
    data: {
      number: body.number,
      capacity: body.capacity,
      status: body.status ?? "AVAILABLE",
      qrToken: randomToken(16),
      sortOrder: count,
    },
  });
  return ok({ table }, 201);
});
