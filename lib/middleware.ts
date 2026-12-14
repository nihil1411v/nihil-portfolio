/**
 * lib/middleware.ts
 *
 * Reusable helpers for all API route handlers:
 *  - CORS enforcement with allowlist
 *  - In-memory rate limiting (per IP) with periodic cleanup (no memory leak)
 *  - Admin JWT verification (cookie-first, falls back to Bearer header)
 *  - Input sanitisation and validation helpers
 */

import { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";

// ─── CORS ─────────────────────────────────────────────────────────────────────
// ALLOWED_ORIGIN must be a bare origin — e.g. https://yourdomain.com
// No trailing slash, no wildcard (/**). The .env.example shows the correct format.

/** Strip accidental trailing /** or / so origin comparison always works. */
function normaliseOrigin(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  return raw.replace(/\/\*+$/, "").replace(/\/$/, "");
}

const ALLOWED_ORIGINS = (
  [
    normaliseOrigin(process.env.ALLOWED_ORIGIN),
    "http://localhost:3000",
    "http://localhost:3001",
  ] as (string | undefined)[]
).filter((o): o is string => Boolean(o));

export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin && ALLOWED_ORIGINS.includes(origin)
      ? origin
      : (ALLOWED_ORIGINS[0] ?? "*");
  return {
    "Access-Control-Allow-Origin":  allowed,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age":       "86400",
  };
}

export function handleCors(req: NextRequest): NextResponse | null {
  if (req.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: corsHeaders(req.headers.get("origin")),
    });
  }
  return null;
}

// ─── Rate limiting ────────────────────────────────────────────────────────────
//
// ⚠️  PRODUCTION WARNING: This in-memory store resets on every cold start and
// is NOT shared across Vercel instances. For real serverless deployments,
// replace with Upstash Redis (@upstash/ratelimit) or Vercel KV.
// Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN in your environment
// and swap checkRateLimit() for an @upstash/ratelimit Sliding Window limiter.
//
// This in-memory fallback is safe for local dev and low-traffic preview URLs.

interface RateLimitEntry {
  count:   number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX      ?? 20);
const WINDOW_MS    = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);

// Periodic cleanup — prevents stale IP entries from accumulating
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimitStore) {
      if (now > entry.resetAt) rateLimitStore.delete(ip);
    }
  }, WINDOW_MS);
}

export function checkRateLimit(ip: string): {
  allowed: boolean;
  retryAfter: number;
} {
  const now   = Date.now();
  const entry = rateLimitStore.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  if (entry.count >= MAX_REQUESTS) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }

  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}

// ─── Admin JWT ────────────────────────────────────────────────────────────────

const JWT_SECRET = new TextEncoder().encode(
  process.env.ADMIN_JWT_SECRET ?? "changeme-dev-secret-32chars-min!!"
);
const JWT_ALG        = "HS256";
const JWT_EXPIRES_IN = "8h";

export async function signAdminToken(username: string): Promise<string> {
  return new SignJWT({ sub: username, role: "admin" })
    .setProtectedHeader({ alg: JWT_ALG })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(JWT_SECRET);
}

export async function verifyAdminToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      algorithms: [JWT_ALG],
    });
    return payload.role === "admin" ? payload : null;
  } catch {
    return null;
  }
}

/** Cookie-first: prefers httpOnly `admin_token` cookie; falls back to Bearer header. */
export function extractToken(req: NextRequest): string | null {
  const cookie = req.cookies.get("admin_token")?.value ?? null;
  if (cookie) return cookie;
  const auth = req.headers.get("authorization") ?? "";
  return auth.startsWith("Bearer ") ? auth.slice(7) : null;
}

export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  const token = extractToken(req);
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: corsHeaders(req.headers.get("origin")) }
    );
  }
  return null;
}

// ─── Validation helpers ───────────────────────────────────────────────────────

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns true only for well-formed UUIDs — prevents SQL injection via id params. */
export function isValidUUID(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** Strip HTML tags, null bytes, and trim whitespace. */
export function sanitize(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, "").replace(/\0/g, "").trim();
}

/** Basic email format check. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Clamp a number between min and max. */
export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
