/**
 * app/api/admin/reviews/route.ts
 *
 * GET    /api/admin/reviews          → All reviews (all statuses)
 * PATCH  /api/admin/reviews?id=uuid  → Update status / message
 * DELETE /api/admin/reviews?id=uuid  → Delete review
 *
 * Auth: httpOnly admin_token cookie OR Authorization: Bearer <jwt>
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  corsHeaders,
  handleCors,
  checkRateLimit,
  getClientIp,
  requireAdmin,
  isValidUUID,
  sanitize,
} from "@/lib/middleware";

function rateCheck(req: NextRequest, headers: Record<string, string>) {
  const ip = getClientIp(req);
  const { allowed, retryAfter } = checkRateLimit(ip);
  if (!allowed)
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
    );
  return null;
}

// ── OPTIONS ──────────────────────────────────────────────────────────────────
export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

// ── GET ───────────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers);
  if (limited) return limited;

  const unauth = await requireAdmin(req);
  if (unauth) return unauth;

  const { data, error } = await supabaseAdmin
    .from("reviews")
    .select("id, name, role, company, text, rating, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[GET /api/admin/reviews]", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reviews" },
      { status: 500, headers }
    );
  }

  return NextResponse.json({ success: true, data }, { status: 200, headers });
}

// ── PATCH ─────────────────────────────────────────────────────────────────────
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers);
  if (limited) return limited;

  const unauth = await requireAdmin(req);
  if (unauth) return unauth;

  const id = req.nextUrl.searchParams.get("id");
  if (!isValidUUID(id))
    return NextResponse.json(
      { success: false, error: "Missing or invalid id" },
      { status: 400, headers }
    );

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid body" },
      { status: 400, headers }
    );
  }

  const VALID_STATUSES = ["pending", "accepted", "rejected"] as const;
  type Status = (typeof VALID_STATUSES)[number];

  const updates: Record<string, unknown> = {};

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status as Status))
      return NextResponse.json(
        { success: false, error: "Invalid status value" },
        { status: 422, headers }
      );
    updates.status = body.status;
  }

  if (body.text !== undefined) {
    updates.text = sanitize(body.text);
  }

  if (Object.keys(updates).length === 0)
    return NextResponse.json(
      { success: false, error: "Nothing to update" },
      { status: 422, headers }
    );

  const { data, error } = await supabaseAdmin
    .from("reviews")
    .update(updates)
    .eq("id", id)
    .select("id, name, role, company, text, rating, status, created_at")
    .single();

  if (error || !data) {
    console.error("[PATCH /api/admin/reviews]", error);
    return NextResponse.json(
      { success: false, error: "Failed to update review" },
      { status: 500, headers }
    );
  }

  return NextResponse.json({ success: true, data }, { status: 200, headers });
}

// ── DELETE ────────────────────────────────────────────────────────────────────
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers);
  if (limited) return limited;

  const unauth = await requireAdmin(req);
  if (unauth) return unauth;

  const id = req.nextUrl.searchParams.get("id");
  if (!isValidUUID(id))
    return NextResponse.json(
      { success: false, error: "Missing or invalid id" },
      { status: 400, headers }
    );

  const { error } = await supabaseAdmin
    .from("reviews")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[DELETE /api/admin/reviews]", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete review" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: null },
    { status: 200, headers }
  );
}