/**
 * lib/supabase.ts
 *
 * Two Supabase clients:
 *  - supabasePublic  → anon key, respects RLS (safe for server-side reads)
 *  - supabaseAdmin   → service role key, bypasses RLS (admin API routes ONLY)
 *
 * NEVER import supabaseAdmin or getSupabaseAdmin in components or
 * client-side code — the service role key must stay server-only.
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey     = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !anonKey) {
  throw new Error(
    "Missing env: NEXT_PUBLIC_SUPABASE_URL and/or NEXT_PUBLIC_SUPABASE_ANON_KEY"
  );
}

/** Public client — RLS-restricted. Safe for reading public data. */
export const supabasePublic = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false },
});

// ─── Admin client (lazy singleton) ───────────────────────────────────────────
//
// Lazy init prevents crashes on cold start when the service role key is absent
// (e.g. preview deployments). The error is thrown only when an admin route
// actually calls getSupabaseAdmin(), leaving all public routes unaffected.

let _admin: ReturnType<typeof createClient> | null = null;

/** Admin client — bypasses RLS. Use ONLY in /app/api/admin/* route handlers. */
export function getSupabaseAdmin(): ReturnType<typeof createClient> {
  if (_admin) return _admin;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error(
      "Missing env: SUPABASE_SERVICE_ROLE_KEY — required for admin routes"
    );
  }

  _admin = createClient(supabaseUrl!, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return _admin;
}

/**
 * Backwards-compatible named export.
 * A Proxy so the error surfaces at call-time, not import-time.
 */
export const supabaseAdmin = new Proxy(
  {} as ReturnType<typeof createClient>,
  {
    get(_target, prop) {
      return (getSupabaseAdmin() as never)[prop as never];
    },
  }
);
