import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import {
  corsHeaders,
  handleCors,
  checkRateLimit,
  getClientIp,
  signAdminToken,
  sanitize,
} from "@/lib/middleware";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const COOKIE_NAME = "admin_token";
const COOKIE_MAX_AGE = 8 * 60 * 60;

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));
  const ip = getClientIp(req);

  const { allowed, retryAfter } = checkRateLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
    );
  }

  let username: string;
  let password: string;

  try {
    const body = await req.json();
    username = sanitize(body?.username);
    password = sanitize(body?.password);
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid body" },
      { status: 400, headers }
    );
  }

  if (!username || !password) {
    return NextResponse.json(
      { success: false, error: "Username and password are required" },
      { status: 422, headers }
    );
  }

  // ── Fetch admin from Supabase ────────────────────────────────────────────
  const { data: admin, error } = await supabase
    .from("admins")
    .select("username, password_hash")
    .eq("username", username)
    .single();

  // Always run bcrypt to prevent timing attacks even if user not found
  const hashToCompare =
    admin?.password_hash ??
    "$2b$12$invalidhashpadding000000000000000000000000000000000000000";

  const passwordMatch = await bcrypt.compare(password, hashToCompare);

  if (error || !admin || !passwordMatch) {
    return NextResponse.json(
      { success: false, error: "Invalid credentials" },
      { status: 401, headers }
    );
  }

  // ── Issue JWT cookie ─────────────────────────────────────────────────────
  const token = await signAdminToken(username);

  const res = NextResponse.json(
    { success: true, data: { token } },
    { status: 200, headers }
  );

  res.headers.set(
    "Set-Cookie",
    `${COOKIE_NAME}=${token}; Max-Age=${COOKIE_MAX_AGE}; Path=/; HttpOnly${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }; SameSite=Strict`
  );

  return res;
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));

  const res = NextResponse.json({ success: true }, { status: 200, headers });

  res.headers.set(
    "Set-Cookie",
    `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }; SameSite=Strict`
  );

  return res;
}