/**
 * app/api/reviews/route.ts
 *
 * GET  /api/reviews
 *   → Returns only reviews with status = 'accepted'
 *   → Public, rate-limited, cached
 *
 * POST /api/reviews
 *   → Submits a new review (status defaults to 'pending' via DB default)
 *   → Public, rate-limited, strictly validated + sanitised
 *   → Admin must accept it before it appears publicly
 */

import { NextRequest, NextResponse } from "next/server";
import { supabasePublic, supabaseAdmin } from "@/lib/supabase";
import {
  corsHeaders,
  handleCors,
  checkRateLimit,
  getClientIp,
  sanitize,
  clamp,
} from "@/lib/middleware";
import type { ApiResponse, DbReview, SubmitReviewBody } from "@/types/api";

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

// ─── GET ──────────────────────────────────────────────────────

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<DbReview[]>>> {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  const ip = getClientIp(req);
  const { allowed, retryAfter } = checkRateLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
    );
  }

  const { data, error } = await supabasePublic
    .from("reviews")
    .select("id, name, role, company, text, rating")
    .eq("status", "accepted")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[GET /api/reviews]", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reviews" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: data as DbReview[] },
    {
      status: 200,
      headers: {
        ...headers,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}

// ─── POST ─────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<{ id: string }>>> {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  // Stricter rate limit for write endpoints (10/min)
  const ip = getClientIp(req);
  const { allowed, retryAfter } = checkRateLimit(`review_post_${ip}`);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait." },
      { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
    );
  }

  let body: Partial<SubmitReviewBody>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400, headers }
    );
  }

  // Sanitise
  const name    = sanitize(body.name);
  const role    = sanitize(body.role);
  const company = sanitize(body.company);
  const text    = sanitize(body.text);
  const rating  = clamp(Number(body.rating) || 0, 1, 5);

  // Validate
  const errors: string[] = [];
  if (!name    || name.length    > 100) errors.push("name must be 1–100 chars");
  if (!role    || role.length    > 100) errors.push("role must be 1–100 chars");
  if (!company || company.length > 100) errors.push("company must be 1–100 chars");
  if (!text    || text.length    < 10 || text.length > 1000)
    errors.push("text must be 10–1000 chars");
  if (rating < 1 || rating > 5) errors.push("rating must be 1–5");

  if (errors.length) {
    return NextResponse.json(
      { success: false, error: errors.join("; ") },
      { status: 422, headers }
    );
  }

  // Insert via admin client so the status field is trustworthy
  // (public client insert still works via RLS policy, but admin is safer here)
  const { data, error } = await supabaseAdmin
    .from("reviews")
    .insert({ name, role, company, text, rating, status: "pending" })
    .select("id")
    .single();

  if (error) {
    console.error("[POST /api/reviews]", error);
    return NextResponse.json(
      { success: false, error: "Failed to submit review" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: { id: data.id } },
    { status: 201, headers }
  );
}
