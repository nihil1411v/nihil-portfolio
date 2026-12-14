import type { MetadataRoute } from "next";
import { supabasePublic } from "@/lib/supabase";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://your-domain.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
  ];

  try {
    const { data: projects } = await supabasePublic
      .from("projects")
      .select("id, updated_at")
      .eq("visible", true);

    const projectRoutes: MetadataRoute.Sitemap = (projects ?? []).map((p) => ({
      url: `${SITE_URL}/projects/${p.id}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    }));

    return [...staticRoutes, ...projectRoutes];
  } catch {
    // DB unreachable at build time — static routes only
    return staticRoutes;
  }
}
