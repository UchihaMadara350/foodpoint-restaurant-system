import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { reservationSchema } from "@/lib/validation";
import { nextSequence } from "@/lib/tokens";

/** Public: request a table reservation. */
export const POST = handle(async (req: Request) => {
  const body = reservationSchema.parse(await req.json());
  const settings = await db.restaurantSetting.findUnique({ where: { id: "default" } });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(body.date + "T00:00:00");
  if (isNaN(date.getTime()) || date < today) {
    return err("Please choose a future date.", 400);
  }
  const maxAdvance = settings?.bookingAdvanceDays ?? 14;
  const latest = new Date(today.getTime() + maxAdvance * 24 * 3600 * 1000);
  if (date > latest) {
    return err(`Reservations can be made up to ${maxAdvance} days in advance.`, 400);
  }
  if (body.guests > (settings?.bookingMaxGuests ?? 20)) {
    return err(`For ${body.guests} guests, please call us directly.`, 400);
  }
  const open = settings?.openTime ?? "11:00";
  const close = settings?.closeTime ?? "23:00";
  if (body.timeSlot < open || body.timeSlot >= close) {
    return err(`We're open ${open}–${close}. Please pick a time inside opening hours.`, 400);
  }

  // Prevent double-booking the same phone+slot.
  const clash = await db.reservation.findFirst({
    where: {
      phone: body.phone,
      date: body.date,
      timeSlot: body.timeSlot,
      status: { in: ["PENDING", "CONFIRMED"] },
    },
  });
  if (clash) return err("You already have a reservation for this time.", 409);

  const code = await nextSequence("reservation", "RSV");
  const reservation = await db.reservation.create({
    data: {
      code,
      name: body.name.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() || null,
      date: body.date,
      timeSlot: body.timeSlot,
      guests: body.guests,
      specialRequest: body.specialRequest?.trim() || "",
      status: "PENDING",
    },
  });

  return ok(
    {
      reservation: {
        code: reservation.code,
        name: reservation.name,
        date: reservation.date,
        timeSlot: reservation.timeSlot,
        guests: reservation.guests,
        status: reservation.status,
      },
    },
    201,
  );
});
