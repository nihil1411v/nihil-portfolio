/**
 * app/api/admin/projects/route.ts
 *
 * GET    /api/admin/projects          → All projects (visible + hidden)
 * POST   /api/admin/projects          → Create project (multipart/form-data)
 * PATCH  /api/admin/projects?id=uuid  → Update project (multipart/form-data)
 * DELETE /api/admin/projects?id=uuid  → Delete project + storage cleanup
 *
 * Auth: Authorization: Bearer <signed-admin-jwt>
 */

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  corsHeaders, handleCors, checkRateLimit, getClientIp, requireAdmin,
} from "@/lib/middleware";
import type { ApiResponse, DbProject } from "@/types/api";

const LOGO_BUCKET      = "project-logos";
const PREVIEW_BUCKET   = "project-previews";
const ALLOWED_MIME     = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX_LOGO_SIZE    = 2 * 1024 * 1024;
const MAX_PREVIEW_SIZE = 5 * 1024 * 1024;

// ─── Rate limit helper ────────────────────────────────────────────────────────

async function uploadImage(file: File, bucket: string, maxSize: number) {
  if (!ALLOWED_MIME.includes(file.type)) return { url: null, error: `Unsupported type: ${file.type}` };
  if (file.size > maxSize) return { url: null, error: `Too large (max ${maxSize / 1024 / 1024} MB)` };

  const ext      = file.name.split(".").pop() ?? "bin";
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const buffer   = new Uint8Array(await file.arrayBuffer());

  const { data, error } = await supabaseAdmin.storage
    .from(bucket).upload(filename, buffer, { contentType: file.type, upsert: false });

  if (error || !data) { console.error(`[upload ${bucket}]`, error); return { url: null, error: "Upload failed" }; }

  const { data: { publicUrl } } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);
  return { url: publicUrl, error: null };
}

async function deleteImageByUrl(publicUrl: string | null | undefined, bucket: string) {
  if (!publicUrl) return;
  const marker = `/object/public/${bucket}/`;
  const idx    = publicUrl.indexOf(marker);
  if (idx === -1) return;
  await supabaseAdmin.storage.from(bucket).remove([decodeURIComponent(publicUrl.slice(idx + marker.length))]);
}

// ─── Form parser ──────────────────────────────────────────────────────────────

async function parseBody(req: NextRequest): Promise<FormData | null> {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    return req.formData().catch(() => null);
  }
  // JSON fallback
  const json = await req.json().catch(() => null);
  if (!json) return null;
  const fd = new FormData();
  Object.entries(json).forEach(([k, v]) => {
    if (v != null && k !== "id") fd.set(k, String(v));
  });
  if (Array.isArray(json.tech_stack)) fd.set("tech_stack", json.tech_stack.join(","));
  if (Array.isArray(json.links))      fd.set("links",      json.links.join(","));
  return fd;
}

function parseFields(fd: FormData) {
  const name        = (fd.get("name")        as string | null)?.trim();
  const role        = (fd.get("role")        as string | null)?.trim() ?? null;
  const year        = fd.get("year")         ? Number(fd.get("year"))        : null;
  const description = (fd.get("description") as string | null)?.trim() ?? null;
  const orderIndex  = fd.get("order_index")  ? Number(fd.get("order_index")) : 0;
  const visible     = fd.get("visible") !== "false";
  const techRaw     = (fd.get("tech_stack")  as string | null)?.trim();
  const linksRaw    = (fd.get("links")       as string | null)?.trim();
  const techStack   = techRaw  ? techRaw.split(",").map((s) => s.trim()).filter(Boolean)  : [];
  const links       = linksRaw ? linksRaw.split(",").map((s) => s.trim()).filter(Boolean) : [];
  return { name, role, year, description, orderIndex, visible, techStack, links };
}

// ─── Rate limit helper ────────────────────────────────────────────────────────

function rateCheck(
  req: NextRequest,
  headers: Record<string, string>
): NextResponse<{ success: false; error: string }> | null {
  const ip = getClientIp(req);
  const { allowed, retryAfter } = checkRateLimit(ip);
  if (!allowed) return NextResponse.json(
    { success: false, error: "Too many requests" },
    { status: 429, headers: { ...headers, "Retry-After": String(retryAfter) } }
  );
  return null;
}

// ─── OPTIONS ─────────────────────────────────────────────────────────────────

export async function OPTIONS(req: NextRequest) {
  return handleCors(req) ?? new NextResponse(null, { status: 204 });
}

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<DbProject[]>>> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers); if (limited) return limited;
  const unauth = await requireAdmin(req); if (unauth) return unauth as NextResponse<ApiResponse<DbProject[]>>;

  const { data, error } = await supabaseAdmin
    .from("projects")
    .select("id, name, role, year, description, tech_stack, links, order_index, logo_url, image_preview, visible")
    .order("order_index", { ascending: true });

  if (error) {
    console.error("[GET /api/admin/projects]", error);
    return NextResponse.json({ success: false, error: "Failed to fetch projects" }, { status: 500, headers });
  }

  return NextResponse.json({ success: true, data: data as DbProject[] }, { status: 200, headers });
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<DbProject>>> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers); if (limited) return limited;
  const unauth = await requireAdmin(req); if (unauth) return unauth as NextResponse<ApiResponse<DbProject>>;

  const fd = await parseBody(req);
  if (!fd) return NextResponse.json({ success: false, error: "Invalid body" }, { status: 400, headers });

  const { name, role, year, description, orderIndex, visible, techStack, links } = parseFields(fd);
  if (!name) return NextResponse.json({ success: false, error: "Name is required" }, { status: 422, headers });

  let logoUrl: string | null = null;
  const logoFile = fd.get("logo") as File | null;
  if (logoFile instanceof File && logoFile.size > 0) {
    const { url, error } = await uploadImage(logoFile, LOGO_BUCKET, MAX_LOGO_SIZE);
    if (error) return NextResponse.json({ success: false, error }, { status: 422, headers });
    logoUrl = url;
  }

  let imagePreview: string | null = null;
  const previewFile = fd.get("image_preview") as File | null;
  if (previewFile instanceof File && previewFile.size > 0) {
    const { url, error } = await uploadImage(previewFile, PREVIEW_BUCKET, MAX_PREVIEW_SIZE);
    if (error) { await deleteImageByUrl(logoUrl, LOGO_BUCKET); return NextResponse.json({ success: false, error }, { status: 422, headers }); }
    imagePreview = url;
  }

  const { data: project, error: dbError } = await supabaseAdmin
    .from("projects")
    .insert({ name, role, year, description, tech_stack: techStack, links, order_index: orderIndex, visible, logo_url: logoUrl, image_preview: imagePreview })
    .select("id, name, role, year, description, tech_stack, links, order_index, logo_url, image_preview, visible")
    .single();

  if (dbError || !project) {
    console.error("[POST /api/admin/projects]", dbError);
    await Promise.allSettled([deleteImageByUrl(logoUrl, LOGO_BUCKET), deleteImageByUrl(imagePreview, PREVIEW_BUCKET)]);
    return NextResponse.json({ success: false, error: "Failed to create project" }, { status: 500, headers });
  }

  return NextResponse.json({ success: true, data: project as DbProject }, { status: 201, headers });
}

// ─── PATCH ────────────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest): Promise<NextResponse<ApiResponse<DbProject>>> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers); if (limited) return limited;
  const unauth = await requireAdmin(req); if (unauth) return unauth as NextResponse<ApiResponse<DbProject>>;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ success: false, error: "Missing id" }, { status: 400, headers });

  const fd = await parseBody(req);
  if (!fd) return NextResponse.json({ success: false, error: "Invalid body" }, { status: 400, headers });

  const { name, role, year, description, orderIndex, visible, techStack, links } = parseFields(fd);

  const { data: existing } = await supabaseAdmin.from("projects").select("logo_url, image_preview").eq("id", id).single();

  let logoUrl: string | null = existing?.logo_url ?? null;
  const logoFile = fd.get("logo") as File | null;
  if (logoFile instanceof File && logoFile.size > 0) {
    const { url, error } = await uploadImage(logoFile, LOGO_BUCKET, MAX_LOGO_SIZE);
    if (error) return NextResponse.json({ success: false, error }, { status: 422, headers });
    await deleteImageByUrl(existing?.logo_url, LOGO_BUCKET);
    logoUrl = url;
  }

  let imagePreview: string | null = existing?.image_preview ?? null;
  const previewFile = fd.get("image_preview") as File | null;
  if (previewFile instanceof File && previewFile.size > 0) {
    const { url, error } = await uploadImage(previewFile, PREVIEW_BUCKET, MAX_PREVIEW_SIZE);
    if (error) return NextResponse.json({ success: false, error }, { status: 422, headers });
    await deleteImageByUrl(existing?.image_preview, PREVIEW_BUCKET);
    imagePreview = url;
  }

  const payload: Record<string, unknown> = { role, year, description, tech_stack: techStack, links, order_index: orderIndex, visible, logo_url: logoUrl, image_preview: imagePreview };
  if (name) payload.name = name;

  const { data: project, error: dbError } = await supabaseAdmin
    .from("projects").update(payload).eq("id", id)
    .select("id, name, role, year, description, tech_stack, links, order_index, logo_url, image_preview, visible")
    .single();

  if (dbError || !project) {
    console.error("[PATCH /api/admin/projects]", dbError);
    return NextResponse.json({ success: false, error: "Failed to update project" }, { status: 500, headers });
  }

  return NextResponse.json({ success: true, data: project as DbProject }, { status: 200, headers });
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest): Promise<NextResponse<ApiResponse<null>>> {
  const headers = corsHeaders(req.headers.get("origin"));
  const limited = rateCheck(req, headers); if (limited) return limited;
  const unauth = await requireAdmin(req); if (unauth) return unauth as NextResponse<ApiResponse<null>>;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ success: false, error: "Missing id" }, { status: 400, headers });

  const { data: existing } = await supabaseAdmin.from("projects").select("logo_url, image_preview").eq("id", id).single();
  const { error: dbError } = await supabaseAdmin.from("projects").delete().eq("id", id);

  if (dbError) {
    console.error("[DELETE /api/admin/projects]", dbError);
    return NextResponse.json({ success: false, error: "Failed to delete project" }, { status: 500, headers });
  }

  await Promise.allSettled([
    deleteImageByUrl(existing?.logo_url,      LOGO_BUCKET),
    deleteImageByUrl(existing?.image_preview, PREVIEW_BUCKET),
  ]);

  return NextResponse.json({ success: true, data: null }, { status: 200, headers });
}