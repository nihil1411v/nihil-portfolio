/**
 * app/api/admin/contacts/route.ts
 *
 * GET    /api/admin/contacts          → All contact submissions
 * DELETE /api/admin/contacts?id=uuid  → Delete a contact entry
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
    .from("contacts")
    .select("id, name, email, phone, description, duration, budget, read, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[GET /api/admin/contacts]", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch contacts" },
      { status: 500, headers }
    );
  }

  return NextResponse.json({ success: true, data }, { status: 200, headers });
}

// ── PATCH – mark as read ──────────────────────────────────────────────────────
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers);
  if (limited) return limited;

  const unauth = await requireAdmin(req);
  if (unauth) return unauth;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid body" },
      { status: 400, headers }
    );
  }

  const id = body?.id;
  if (!isValidUUID(id as string))
    return NextResponse.json(
      { success: false, error: "Missing or invalid id" },
      { status: 400, headers }
    );

  const { error } = await supabaseAdmin
    .from("contacts")
    .update({ read: true })
    .eq("id", id);

  if (error) {
    console.error("[PATCH /api/admin/contacts]", error);
    return NextResponse.json(
      { success: false, error: "Failed to update contact" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: { id } },
    { status: 200, headers }
  );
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
    .from("contacts")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[DELETE /api/admin/contacts]", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete contact" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: null },
    { status: 200, headers }
  );
}