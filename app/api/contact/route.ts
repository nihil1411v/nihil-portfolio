/**
 * app/api/contact/route.ts
 *
 * POST /api/contact
 *   → Stores a contact/project enquiry in the database
 *   → Public, rate-limited (5 per 10 min per IP), strictly validated
 *   → No sensitive data is returned in the response
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  corsHeaders,
  handleCors,
  checkRateLimit,
  getClientIp,
  sanitize,
  isValidEmail,
} from "@/lib/middleware";
import type { ApiResponse, SubmitContactBody } from "@/types/api";

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

// Contact submissions: 5 per 10 minutes per IP (prevent spam)
const CONTACT_MAX = 5;
const CONTACT_WINDOW_MS = 10 * 60 * 1000;

const contactLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkContactLimit(ip: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const entry = contactLimitStore.get(ip);

  if (!entry || now > entry.resetAt) {
    contactLimitStore.set(ip, { count: 1, resetAt: now + CONTACT_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  if (entry.count >= CONTACT_MAX) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }

  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<null>>> {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  const ip = getClientIp(req);
  const { allowed, retryAfter } = checkContactLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
    );
  }

  let body: Partial<SubmitContactBody>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400, headers }
    );
  }

  // Sanitise all fields
  const name        = sanitize(body.name);
  const email       = sanitize(body.email).toLowerCase();
  const phone       = sanitize(body.phone);
  const description = sanitize(body.description);
  const duration    = sanitize(body.duration);
  const budget      = sanitize(body.budget);

  // Validate
  const errors: string[] = [];
  if (!name  || name.length  > 100)          errors.push("name must be 1–100 chars");
  if (!email || !isValidEmail(email))         errors.push("valid email is required");
  if (email.length > 254)                     errors.push("email is too long");
  if (!description || description.length < 10 || description.length > 2000)
    errors.push("description must be 10–2000 chars");
  if (phone   && phone.length   > 30)         errors.push("phone is too long");
  if (duration && duration.length > 100)      errors.push("duration is too long");
  if (budget  && budget.length  > 100)        errors.push("budget is too long");

  if (errors.length) {
    return NextResponse.json(
      { success: false, error: errors.join("; ") },
      { status: 422, headers }
    );
  }

  const { error } = await supabaseAdmin.from("contacts").insert({
    name,
    email,
    phone:       phone       || null,
    description,
    duration:    duration    || null,
    budget:      budget      || null,
    read:        false,
  });

  if (error) {
    console.error("[POST /api/contact]", error);
    return NextResponse.json(
      { success: false, error: "Failed to save your message. Please try again." },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: null },
    { status: 201, headers }
  );
}
