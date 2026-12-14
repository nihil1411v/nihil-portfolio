/**
 * lib/api.ts
 *
 * Typed frontend fetch helpers.
 * All components call these — never Supabase directly.
 */

import type {
  DbProject,
  DbReview,
  SubmitContactBody,
  SubmitReviewBody,
  ApiResponse,
} from "@/types/api";

// ─── Base helper (JSON) ───────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
    });
  } catch {
    return { success: false, error: "Network error — please check your connection" };
  }

  try {
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
  }
}

/**
 * For multipart/form-data requests (file uploads).
 * Never set Content-Type manually — browser sets it with the correct boundary.
 */
async function apiFetchForm<T>(
  path: string,
  method: "POST" | "PATCH",
  formData: FormData,
  token: string
): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
  } catch {
    return { success: false, error: "Network error — please check your connection" };
  }

  try {
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
  }
}

function adminHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

// ─── Helper: normalise a raw link value into { label, url } ──────────────────
// The DB stores links as plain URL strings (e.g. "https://github.com/...")
// but the Project type expects ProjectLink[] ({ label, url }).

function normaliseLink(l: unknown): import("@/types/project").ProjectLink {
  if (typeof l === "object" && l !== null && "url" in l) {
    // Already a {label, url} object — pass through
    const obj = l as { label?: string; url: string };
    return {
      label: obj.label ?? hostnameOf(obj.url),
      url: obj.url,
    };
  }
  // Plain URL string
  const url = String(l);
  return { label: hostnameOf(url), url };
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// ─── Public endpoints ─────────────────────────────────────────────────────────

export async function fetchProjects(): Promise<import("@/types/project").Project[]> {
  const result = await apiFetch<DbProject[]>("/api/projects", { cache: "no-store" } as RequestInit);
  if (!result.success) throw new Error(result.error);
  return result.data.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    year: p.year,
    description: p.description,
    techStack: p.tech_stack ?? [],
    links: (p.links ?? []).map(normaliseLink),
    logoUrl: p.logo_url,
    imagePreview: p.image_preview,
  }));
}

export async function fetchReviews(): Promise<import("@/types/project").Review[]> {
  const result = await apiFetch<DbReview[]>("/api/reviews", { cache: "no-store" } as RequestInit);
  if (!result.success) throw new Error(result.error);
  return result.data.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    company: r.company,
    text: r.text,
    rating: r.rating,
  }));
}

export async function submitContact(body: SubmitContactBody): Promise<ApiResponse<null>> {
  return apiFetch<null>("/api/contact", { method: "POST", body: JSON.stringify(body) });
}

export async function submitReview(body: SubmitReviewBody): Promise<ApiResponse<{ id: string }>> {
  return apiFetch<{ id: string }>("/api/reviews", { method: "POST", body: JSON.stringify(body) });
}

// ─── Admin: auth ──────────────────────────────────────────────────────────────

export async function adminLogin(
  username: string,
  password: string
): Promise<ApiResponse<{ token: string }>> {
  return apiFetch<{ token: string }>("/api/admin/auth", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

// ─── Admin: reviews ───────────────────────────────────────────────────────────

export async function adminFetchReviews(
  token: string,
  status?: "pending" | "accepted" | "rejected"
): Promise<DbReview[]> {
  const url = status ? `/api/admin/reviews?status=${status}` : "/api/admin/reviews";
  const result = await apiFetch<DbReview[]>(url, { headers: adminHeaders(token) });
  if (!result.success) throw new Error(result.error ?? "Failed to fetch reviews");
  return result.data;
}

export async function adminUpdateReview(
  token: string,
  id: string,
  status: "accepted" | "rejected" | "pending"
): Promise<ApiResponse<{ id: string; status: string }>> {
  return apiFetch<{ id: string; status: string }>(
    `/api/admin/reviews?id=${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: adminHeaders(token),
      body: JSON.stringify({ status }),
    }
  );
}

export async function adminDeleteReview(token: string, id: string): Promise<ApiResponse<null>> {
  return apiFetch<null>(`/api/admin/reviews?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: adminHeaders(token),
  });
}

// ─── Admin: contacts ──────────────────────────────────────────────────────────

export async function adminFetchContacts(token: string, unreadOnly = false) {
  const url = unreadOnly ? "/api/admin/contacts?unread=true" : "/api/admin/contacts";
  const result = await apiFetch(url, { headers: adminHeaders(token) });
  if (!result.success) throw new Error((result as { success: false; error: string }).error ?? "Failed to fetch contacts");
  return (result as { success: true; data: unknown }).data;
}

export async function adminMarkContactRead(token: string, id: string): Promise<ApiResponse<{ id: string }>> {
  return apiFetch<{ id: string }>("/api/admin/contacts", {
    method: "PATCH",
    headers: adminHeaders(token),
    body: JSON.stringify({ id, read: true }),
  });
}

// ─── Admin: projects ──────────────────────────────────────────────────────────

export async function adminFetchProjects(token: string): Promise<DbProject[]> {
  const result = await apiFetch<DbProject[]>("/api/admin/projects", {
    headers: adminHeaders(token),
  });
  if (!result.success) throw new Error(result.error ?? "Failed to fetch projects");
  return result.data;
}

export interface ProjectFormData {
  name: string;
  role: string;
  year: string;
  description: string;
  tech_stack: string[];
  links: string[];
  order_index: number;
  visible: boolean;
  logo?: File | null;
  image_preview?: File | null;
}

/** Admin: create a project with optional image uploads from device. */
export async function adminCreateProject(
  token: string,
  project: ProjectFormData
): Promise<ApiResponse<DbProject>> {
  const fd = new FormData();
  fd.set("name",        project.name);
  fd.set("role",        project.role);
  fd.set("year",        String(project.year));
  fd.set("description", project.description);
  fd.set("tech_stack",  project.tech_stack.join(","));
  fd.set("links",       project.links.join(","));
  fd.set("order_index", String(project.order_index));
  fd.set("visible",     String(project.visible));
  if (project.logo)          fd.set("logo",          project.logo);
  if (project.image_preview) fd.set("image_preview", project.image_preview);

  return apiFetchForm<DbProject>("/api/admin/projects", "POST", fd, token);
}

/** Admin: update a project. Pass File to swap image, omit to keep existing. */
export async function adminUpdateProject(
  token: string,
  id: string,
  patch: Partial<ProjectFormData>
): Promise<ApiResponse<DbProject>> {
  const fd = new FormData();
  if (patch.name        != null) fd.set("name",        patch.name);
  if (patch.role        != null) fd.set("role",        patch.role);
  if (patch.year        != null) fd.set("year",        String(patch.year));
  if (patch.description != null) fd.set("description", patch.description);
  if (patch.tech_stack)          fd.set("tech_stack",  patch.tech_stack.join(","));
  if (patch.links)               fd.set("links",       patch.links.join(","));
  if (patch.order_index != null) fd.set("order_index", String(patch.order_index));
  if (patch.visible     != null) fd.set("visible",     String(patch.visible));
  if (patch.logo)                fd.set("logo",          patch.logo);
  if (patch.image_preview)       fd.set("image_preview", patch.image_preview);

  return apiFetchForm<DbProject>(
    `/api/admin/projects?id=${encodeURIComponent(id)}`,
    "PATCH",
    fd,
    token
  );
}

export async function adminDeleteProject(token: string, id: string): Promise<ApiResponse<null>> {
  return apiFetch<null>(`/api/admin/projects?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: adminHeaders(token),
  });
}