import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin-auth";
import { randomToken } from "@/lib/tokens";
import { tableUrl } from "@/lib/qr";
import { ACTIVE_SESSION_STATUSES } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

// Regenerate the QR token (revokes the old QR code).
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const table = await db.diningTable.findUnique({ where: { id } });
  if (!table) return err("Table not found.", 404);
  const active = await db.tableSession.findFirst({
    where: { tableId: id, status: { in: [...ACTIVE_SESSION_STATUSES] } },
    select: { id: true },
  });
  if (active) {
    return err("Clear the active session before regenerating the QR code.", 409);
  }
  const updated = await db.diningTable.update({
    where: { id },
    data: { qrToken: randomToken(16), qrTokenVersion: { increment: 1 } },
  });
  return ok({ tableNumber: updated.number, url: tableUrl(updated.qrToken) });
});

// PNG QR code for download/print.
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const table = await db.diningTable.findUnique({ where: { id } });
  if (!table) return err("Table not found.", 404);
  const { default: QRCode } = await import("qrcode");
  const png = await QRCode.toBuffer(tableUrl(table.qrToken), {
    width: 1024,
    margin: 2,
    color: { dark: "#202020", light: "#ffffff" },
  });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="table-${table.number}-qr.png"`,
    },
  });
});
