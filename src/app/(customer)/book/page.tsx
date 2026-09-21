"use client";
import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Fields";
import { LoadingState } from "@/components/ui/States";
import { post, ApiError } from "@/lib/api";

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

const SLOTS = [
  "12:00", "12:30", "13:00", "13:30", "14:00",
  "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30",
];

function slotLabel(s: string): string {
  const [h, m] = s.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

interface Reservation {
  id: string;
  date: string;
  timeSlot: string;
  guests: number;
  name: string;
}

export default function BookPage() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 30);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(toISODate(tomorrow));
  const [timeSlot, setTimeSlot] = useState("19:00");
  const [guests, setGuests] = useState("2");
  const [specialRequest, setSpecialRequest] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Reservation | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }
    if (!/^[+\d][\d\s-]{6,19}$/.test(phone.trim())) {
      setError("Please enter a valid phone number.");
      return;
    }
    const g = parseInt(guests, 10);
    if (!g || g < 1) {
      setError("Please choose the number of guests.");
      return;
    }

    setSubmitting(true);
    try {
      const d = await post<{ reservation: Reservation }>("/api/reservations", {
        name: name.trim(),
        phone: phone.trim(),
        date,
        timeSlot,
        guests: g,
        specialRequest: specialRequest.trim(),
      });
      setDone(d.reservation);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Could not make the reservation.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Card className="p-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-success-soft text-3xl">
          ✓
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold">
          Table reserved!
        </h1>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
          We look forward to hosting you, {done.name}.
        </p>
        <dl className="mx-auto mt-4 max-w-xs rounded-[14px] bg-cream p-4 text-left text-sm">
          <div className="flex justify-between py-1">
            <dt className="text-muted">Date</dt>
            <dd className="font-semibold">{done.date}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-muted">Time</dt>
            <dd className="font-semibold">{slotLabel(done.timeSlot)}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-muted">Guests</dt>
            <dd className="font-semibold">{done.guests}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-muted">Reference</dt>
            <dd className="font-mono text-xs font-semibold">
              {done.id.slice(0, 8).toUpperCase()}
            </dd>
          </div>
        </dl>
        <p className="mx-auto mt-3 max-w-xs text-xs text-muted">
          Please arrive within 15 minutes of your slot. To change or cancel,
          call the restaurant.
        </p>
        <Link href="/" className="mt-6 inline-block">
          <Button>Back to home</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Book a table
        </h1>
        <p className="text-sm text-muted">
          Reserve ahead and skip the wait. Free cancellation by phone.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="bk-name" required>
              <Input
                id="bk-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. rishi Sharma"
                autoComplete="name"
              />
            </Field>
            <Field label="Phone" htmlFor="bk-phone" required>
              <Input
                id="bk-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 98765 43210"
                inputMode="tel"
                autoComplete="tel"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date" htmlFor="bk-date" required>
              <Input
                id="bk-date"
                type="date"
                value={date}
                min={toISODate(tomorrow)}
                max={toISODate(maxDate)}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Time" htmlFor="bk-time" required>
              <Select
                id="bk-time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              >
                {SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {slotLabel(s)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Guests" htmlFor="bk-guests" required>
            <Select
              id="bk-guests"
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "guest" : "guests"}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Special requests"
            htmlFor="bk-notes"
            hint="Optional — birthday, wheelchair access, etc."
          >
            <Textarea
              id="bk-notes"
              value={specialRequest}
              onChange={(e) => setSpecialRequest(e.target.value)}
              placeholder="Anything we should prepare for?"
              maxLength={500}
            />
          </Field>

          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" loading={submitting}>
            Reserve my table
          </Button>
        </form>
      </Card>
      {submitting && <LoadingState label="Reserving…" />}
    </div>
  );
}
