"use client";
import Link from "next/link";
import { useSession } from "@/components/customer/useSession";

/** Shows a "resume your table" banner on the landing page when this device has an active table session. */
export function SessionCta() {
  const { session } = useSession();
  if (!session) return null;
  return (
    <div className="bg-cream px-4 py-4">
      <Link
        href="/session"
        className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-[14px] bg-coffee px-5 py-4 text-white shadow-[var(--shadow-card)] transition-transform active:scale-[0.99]"
      >
        <span>
          <span className="block text-xs font-bold uppercase tracking-[0.18em] text-white/60">
            You&apos;re dining with us
          </span>
          <span className="font-display text-xl font-bold">
            Table {session.tableNumber} · Resume your order →
          </span>
        </span>
        <span className="rounded-full bg-success px-3 py-1 text-xs font-extrabold text-white">
          Active
        </span>
      </Link>
    </div>
  );
}
