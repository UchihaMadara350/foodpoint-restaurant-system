import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getIronSession } from "iron-session";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Admin area (except the login page itself) needs a valid admin session.
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    const password = process.env.SESSION_PASSWORD;
    if (!password) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    const session = await getIronSession<{ adminId?: string }>(
      req.cookies as never,
      {
        password,
        cookieName: "fp_admin",
        cookieOptions: { secure: process.env.NODE_ENV === "production" },
      },
    );
    if (!session.adminId) {
      const login = new URL("/admin/login", req.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
