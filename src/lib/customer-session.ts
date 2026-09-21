import { cookies } from "next/headers";
import { db } from "./db";
import { ACTIVE_SESSION_STATUSES } from "./types";

export const CUSTOMER_SESSION_COOKIE = "fp_table_session";

/**
 * Resolve the customer's live table session from the httpOnly cookie.
 * Returns null when there is no cookie, or the token doesn't map to an
 * ACTIVE session. Never trusts URL parameters.
 */
export async function getCustomerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.tableSession.findFirst({
    where: { sessionToken: token, status: { in: [...ACTIVE_SESSION_STATUSES] } },
    include: { table: true },
  });
  return session;
}

/** Set the customer session cookie after a session is created/resumed. */
export async function setCustomerSessionCookie(sessionToken: string) {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 6, // 6 hours — longer than any reasonable meal
  });
}

export async function clearCustomerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_SESSION_COOKIE);
}
