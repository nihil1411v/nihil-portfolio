/**
 * app/api/admin/upload/route.ts
 * POST /api/admin/upload — uploads image to Supabase Storage "project-assets" bucket
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { corsHeaders, handleCors, requireAdmin } from "@/lib/middleware";
import type { ApiResponse } from "@/types/api";

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<{ url: string }>>> {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  const authError = await requireAdmin(req);
  if (authError) return authError as NextResponse<ApiResponse<{ url: string }>>;

  let formData: FormData;
  try { formData = await req.formData(); }
  catch { return NextResponse.json({ success: false, error: "Invalid form data" }, { status: 400, headers }); }

  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400, headers });

  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
  if (!allowed.includes(file.type))
    return NextResponse.json({ success: false, error: "Only images allowed (jpg, png, webp, gif, svg)" }, { status: 422, headers });

  if (file.size > 5 * 1024 * 1024)
    return NextResponse.json({ success: false, error: "Max 5MB" }, { status: 422, headers });

  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const buf = new Uint8Array(await file.arrayBuffer());

  const { error: uploadError } = await supabaseAdmin.storage
    .from("project-assets").upload(path, buf, { contentType: file.type, upsert: false });

  if (uploadError) {
    console.error("[upload]", uploadError);
    return NextResponse.json({ success: false, error: "Upload failed: " + uploadError.message }, { status: 500, headers });
  }

  const { data: urlData } = supabaseAdmin.storage.from("project-assets").getPublicUrl(path);
  return NextResponse.json({ success: true, data: { url: urlData.publicUrl } }, { status: 200, headers });
}
