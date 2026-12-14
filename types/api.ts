/**
 * types/api.ts
 *
 * Shared types used across API routes and the frontend fetch helpers.
 */

// ─── Database row shapes ──────────────────────────────────────

export interface DbProject {
  id: string;
  name: string;
  role: string;
  year: string;
  description: string;
  tech_stack: string[];
  links: { label: string; url: string }[];
  order_index: number;
  visible: boolean;
  logo_url?: string;
  image_preview?: string;
  created_at: string;
  updated_at: string;
}

export interface DbReview {
  id: string;
  name: string;
  role: string;
  company: string;
  text: string;
  rating: number;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  updated_at: string;
}

export interface DbContact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  description: string;
  duration?: string;
  budget?: string;
  read: boolean;
  created_at: string;
}

// ─── Request bodies ───────────────────────────────────────────

export interface SubmitReviewBody {
  name: string;
  role: string;
  company: string;
  text: string;
  rating: number;
}

export interface SubmitContactBody {
  name: string;
  email: string;
  phone?: string;
  description: string;
  duration?: string;
  budget?: string;
}

// ─── API response shape ───────────────────────────────────────

export type ApiResponse<T = null> =
  | { success: true; data: T }
  | { success: false; error: string };
