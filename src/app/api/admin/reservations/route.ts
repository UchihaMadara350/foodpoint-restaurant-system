import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";

export const GET = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const filter = url.searchParams.get("filter") ?? "upcoming"; // today|upcoming|completed|cancelled
  const today = new Date().toISOString().slice(0, 10);

  const where =
    filter === "today"
      ? { date: today, status: { in: ["PENDING", "CONFIRMED"] } }
      : filter === "completed"
        ? { status: "COMPLETED" }
        : filter === "cancelled"
          ? { status: "CANCELLED" }
          : { date: { gte: today }, status: { in: ["PENDING", "CONFIRMED"] } };

  const reservations = await db.reservation.findMany({
    where,
    orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
    take: 200,
    include: { table: { select: { number: true } } },
  });
  return ok({ reservations });
});

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]).optional(),
  tableId: z.string().nullable().optional(),
});

export const PATCH = handle(async (req: Request) => {
  await requireAdmin();
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return err("Missing reservation id.", 400);
  const body = patchSchema.parse(await req.json());

  if (body.tableId) {
    const table = await db.diningTable.findUnique({ where: { id: body.tableId } });
    if (!table) return err("Table not found.", 404);
  }

  const reservation = await db.reservation.update({
    where: { id },
    data: {
      ...(body.status ? { status: body.status } : {}),
      ...(body.tableId !== undefined ? { tableId: body.tableId } : {}),
    },
  });
  return ok({ reservation });
});
