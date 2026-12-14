/**
 * app/api/projects/route.ts
 *
 * GET /api/projects
 *   → Returns all visible projects ordered by order_index ASC
 *   → Public endpoint, no auth required
 *   → Rate-limited
 */

import { NextRequest, NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabase";
import { corsHeaders, handleCors, checkRateLimit, getClientIp } from "@/lib/middleware";
import type { ApiResponse, DbProject } from "@/types/api";

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<DbProject[]>>> {
  const origin  = req.headers.get("origin");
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
    .from("projects")
    .select("id, name, role, year, description, tech_stack, links, order_index, logo_url, image_preview")
    .eq("visible", true)
    .order("order_index", { ascending: true });

  if (error) {
    console.error("[GET /api/projects]", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch projects" },
      { status: 500, headers }
    );
  }

  return NextResponse.json(
    { success: true, data: data as DbProject[] },
    {
      status: 200,
      headers: {
        ...headers,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}