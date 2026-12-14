import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/middleware";

/** Routes that require a valid admin JWT (cookie OR Authorization header). */
const ADMIN_ROUTES = ["/rinipvd", "/api/admin"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── Admin route guard ────────────────────────────────────────────────────
  const isAdminRoute = ADMIN_ROUTES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isAdminRoute) {
    // 1. Try cookie first (preferred – httpOnly, Secure, SameSite=Strict)
    const cookieToken = req.cookies.get("admin_token")?.value ?? null;

    // 2. Fall back to Authorization header (for programmatic API clients)
    const authHeader = req.headers.get("authorization") ?? "";
    const headerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    const token = cookieToken ?? headerToken;

    const payload = token
      ? await verifyAdminToken(token).catch(() => null)
      : null;

    if (!payload) {
      // API routes → 401 JSON; page routes → redirect to login
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { success: false, error: "Unauthorized" },
          { status: 401 }
        );
      }
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/admin";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
  }

  // ── Pass through, appending security headers to every response ───────────
  const response = NextResponse.next();

  response.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set(
    "Referrer-Policy",
    "strict-origin-when-cross-origin"
  );

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all paths EXCEPT:
     * - _next/static   (static assets)
     * - _next/image    (image optimisation)
     * - favicon.ico
     * - /public files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};