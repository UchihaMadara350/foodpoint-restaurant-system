import { getIronSession, type IronSession } from "iron-session";
import { cookies } from "next/headers";
import { db } from "./db";

export interface AdminSessionData {
  adminId?: string;
  email?: string;
  name?: string;
}

function sessionOptions() {
  const password = process.env.SESSION_PASSWORD;
  if (!password || password.length < 32) {
    throw new Error(
      "SESSION_PASSWORD must be set to a string of at least 32 characters.",
    );
  }
  return {
    password,
    cookieName: "fp_admin",
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      maxAge: 60 * 60 * 12, // 12 hours
    },
  };
}

export async function getAdminSession(): Promise<
  IronSession<AdminSessionData>
> {
  return getIronSession<AdminSessionData>(await cookies(), sessionOptions());
}

/** Returns the logged-in admin, or null. */
export async function currentAdmin() {
  const session = await getAdminSession();
  if (!session.adminId) return null;
  const admin = await db.admin.findUnique({
    where: { id: session.adminId },
    select: { id: true, email: true, name: true },
  });
  return admin;
}

/** Use at the top of admin API routes / server components. Throws if unauthenticated. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) {
    const err = new Error("Unauthorized") as Error & { status?: number };
    err.status = 401;
    throw err;
  }
  return admin;
}
