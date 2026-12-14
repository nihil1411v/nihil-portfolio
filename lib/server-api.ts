/**
 * lib/server-api.ts — Server-only data helpers
 *
 * Call Supabase directly from Server Components (page.tsx, layout.tsx, etc.).
 * Do NOT use lib/api.ts here — relative fetch() URLs don't resolve in Node.js.
 */

import { supabasePublic } from "@/lib/supabase";
import type { Project, Review, ProjectLink } from "@/types/project";

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function normaliseLink(raw: unknown): ProjectLink {
  if (typeof raw === "object" && raw !== null && "url" in raw) {
    const obj = raw as { label?: string; url: string };
    return { label: obj.label ?? hostnameOf(obj.url), url: obj.url };
  }
  const url = String(raw);
  return { label: hostnameOf(url), url };
}

export async function fetchProjectsServer(): Promise<Project[]> {
  const { data, error } = await supabasePublic
    .from("projects")
    .select(
      "id, name, role, year, description, tech_stack, links, order_index, logo_url, image_preview"
    )
    .eq("visible", true)
    .order("order_index", { ascending: true });

  if (error) {
    console.error("[fetchProjectsServer]", error.message);
    throw new Error(error.message);
  }

  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    year: p.year,
    description: p.description,
    techStack: p.tech_stack ?? [],
    links: (p.links ?? []).map(normaliseLink),
    logoUrl: p.logo_url ?? "",
    imagePreview: p.image_preview ?? "",
  }));
}

export async function fetchReviewsServer(): Promise<Review[]> {
  const { data, error } = await supabasePublic
    .from("reviews")
    .select("id, name, role, company, text, rating")
    .eq("status", "accepted")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[fetchReviewsServer]", error.message);
    throw new Error(error.message);
  }

  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    company: r.company,
    text: r.text,
    rating: r.rating,
  }));
}
