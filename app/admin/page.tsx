"use client";

/**
 * app/admin/page.tsx
 *
 * Simple admin dashboard for:
 *  - Logging in (gets JWT)
 *  - Accepting / rejecting / deleting reviews
 *  - Viewing contact submissions
 *  - Managing projects (create, toggle visibility, delete)
 *
 * No external UI libraries needed beyond what's already in the project.
 */

import { useState, useEffect, useCallback } from "react";
import {
  adminLogin,
  adminFetchReviews,
  adminUpdateReview,
  adminDeleteReview,
  adminFetchContacts,
  adminMarkContactRead,
  adminFetchProjects,
  adminUpdateProject,
  adminDeleteProject,
  adminCreateProject,
} from "@/lib/api";
import type { DbReview, DbContact, DbProject } from "@/types/api";

// ─── Types ────────────────────────────────────────────────────

type Tab = "reviews" | "contacts" | "projects";

// ─── LoginForm ────────────────────────────────────────────────

function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await adminLogin(username, password);
    setLoading(false);
    if (result.success) {
      onLogin(result.data.token);
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-8 shadow-lg"
      >
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Login</h1>
        {error && (
          <p className="rounded-lg bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>
        )}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-foreground py-2 text-sm font-semibold text-background disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

// ─── ReviewsTab ───────────────────────────────────────────────

function ReviewsTab({ token }: { token: string }) {
  const [reviews, setReviews]   = useState<DbReview[]>([]);
  const [filter, setFilter]     = useState<"all" | "pending" | "accepted" | "rejected">("pending");
  const [loading, setLoading]   = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchReviews(token, filter === "all" ? undefined : filter);
      setReviews(data);
    } finally {
      setLoading(false);
    }
  }, [token, filter]);

  useEffect(() => { load(); }, [load]);

  const update = async (id: string, status: "accepted" | "rejected" | "pending") => {
    setActionId(id);
    await adminUpdateReview(token, id, status);
    await load();
    setActionId(null);
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this review permanently?")) return;
    setActionId(id);
    await adminDeleteReview(token, id);
    await load();
    setActionId(null);
  };

  const FILTERS = ["pending", "accepted", "rejected", "all"] as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1 text-xs font-medium capitalize transition-colors ${
              filter === f
                ? "bg-foreground text-background"
                : "border border-border text-muted-foreground hover:border-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reviews found.</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-border bg-card p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-foreground">{r.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.role} · {r.company}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    r.status === "accepted"
                      ? "bg-green-500/10 text-green-600"
                      : r.status === "rejected"
                      ? "bg-red-500/10 text-red-500"
                      : "bg-yellow-500/10 text-yellow-600"
                  }`}
                >
                  {r.status}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
              <p className="text-sm text-foreground leading-relaxed">{r.text}</p>
              <div className="flex gap-2 pt-1">
                {r.status !== "accepted" && (
                  <button
                    disabled={actionId === r.id}
                    onClick={() => update(r.id, "accepted")}
                    className="rounded-lg bg-green-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Accept
                  </button>
                )}
                {r.status !== "rejected" && (
                  <button
                    disabled={actionId === r.id}
                    onClick={() => update(r.id, "rejected")}
                    className="rounded-lg bg-yellow-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}
                <button
                  disabled={actionId === r.id}
                  onClick={() => remove(r.id)}
                  className="rounded-lg bg-destructive px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── ContactsTab ──────────────────────────────────────────────

function ContactsTab({ token }: { token: string }) {
  const [contacts, setContacts] = useState<DbContact[]>([]);
  const [loading, setLoading]   = useState(true);
  const [unreadOnly, setUnread] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchContacts(token, unreadOnly) as DbContact[];
      setContacts(data);
    } finally {
      setLoading(false);
    }
  }, [token, unreadOnly]);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id: string) => {
    await adminMarkContactRead(token, id);
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, read: true } : c)));
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(e) => setUnread(e.target.checked)}
          className="rounded"
        />
        Show unread only
      </label>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : contacts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No contacts found.</p>
      ) : (
        <div className="space-y-3">
          {contacts.map((c) => (
            <div
              key={c.id}
              className={`rounded-xl border p-4 space-y-2 ${
                c.read ? "border-border bg-card" : "border-foreground/30 bg-card"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-foreground">
                    {c.name}
                    {!c.read && (
                      <span className="ml-2 inline-block rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        NEW
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.email}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(c.created_at).toLocaleDateString()}
                </p>
              </div>
              <p className="text-sm text-foreground leading-relaxed">{c.description}</p>
              {(c.duration || c.budget) && (
                <p className="text-xs text-muted-foreground">
                  {c.duration && `Duration: ${c.duration}`}
                  {c.duration && c.budget && " · "}
                  {c.budget && `Budget: ${c.budget}`}
                </p>
              )}
              {!c.read && (
                <button
                  onClick={() => markRead(c.id)}
                  className="rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── ProjectsTab ──────────────────────────────────────────────

function ProjectsTab({ token }: { token: string }) {
  const [projects, setProjects] = useState<DbProject[]>([]);
  const [loading, setLoading]   = useState(true);
  const [adding, setAdding]     = useState(false);
  const [newProject, setNew]    = useState({
    name: "", role: "", year: new Date().getFullYear().toString(),
    description: "", tech_stack: "", links: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchProjects(token);
      setProjects(data);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const toggleVisible = async (p: DbProject) => {
    await adminUpdateProject(token, p.id, { visible: !p.visible });
    setProjects((prev) =>
      prev.map((x) => (x.id === p.id ? { ...x, visible: !x.visible } : x))
    );
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this project permanently?")) return;
    await adminDeleteProject(token, id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const techStack = newProject.tech_stack
      .split(",").map((t) => t.trim()).filter(Boolean);
    const links = newProject.links
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, i) => ({ label: `Link ${i + 1}`, url: l }));

    await adminCreateProject(token, {
      name: newProject.name,
      role: newProject.role,
      year: newProject.year,
      description: newProject.description,
      tech_stack: techStack,
      links,
      order_index: projects.length,
      visible: true,
    });
    setAdding(false);
    setNew({ name: "", role: "", year: new Date().getFullYear().toString(), description: "", tech_stack: "", links: "" });
    await load();
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setAdding(!adding)}
        className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
      >
        {adding ? "Cancel" : "+ Add Project"}
      </button>

      {adding && (
        <form onSubmit={handleAdd} className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-foreground">New Project</h3>
          {[
            { key: "name", label: "Name", type: "text" },
            { key: "role", label: "Role", type: "text" },
            { key: "year", label: "Year", type: "text" },
          ].map(({ key, label, type }) => (
            <div key={key} className="space-y-1">
              <label className="text-xs text-muted-foreground">{label}</label>
              <input
                type={type}
                required
                value={newProject[key as keyof typeof newProject]}
                onChange={(e) => setNew((p) => ({ ...p, [key]: e.target.value }))}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ))}
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Description</label>
            <textarea
              required
              rows={3}
              value={newProject.description}
              onChange={(e) => setNew((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tech stack (comma-separated)</label>
            <input
              type="text"
              value={newProject.tech_stack}
              onChange={(e) => setNew((p) => ({ ...p, tech_stack: e.target.value }))}
              placeholder="React, TypeScript, Tailwind"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Links (comma-separated URLs)</label>
            <input
              type="text"
              value={newProject.links}
              onChange={(e) => setNew((p) => ({ ...p, links: e.target.value }))}
              placeholder="https://... , https://..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            Create Project
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">No projects yet.</p>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p.id} className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.role} · {p.year}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    p.visible
                      ? "bg-green-500/10 text-green-600"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {p.visible ? "Visible" : "Hidden"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => toggleVisible(p)}
                  className="rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  {p.visible ? "Hide" : "Show"}
                </button>
                <button
                  onClick={() => remove(p.id)}
                  className="rounded-lg bg-destructive px-3 py-1 text-xs text-white"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab]     = useState<Tab>("reviews");

  // Persist token in sessionStorage (clears on browser close)
  useEffect(() => {
    const saved = sessionStorage.getItem("admin_token");
    if (saved) setToken(saved);
  }, []);

  const handleLogin = (t: string) => {
    sessionStorage.setItem("admin_token", t);
    setToken(t);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("admin_token");
    setToken(null);
  };

  if (!token) return <LoginForm onLogin={handleLogin} />;

  const TABS: { key: Tab; label: string }[] = [
    { key: "reviews",  label: "Reviews"  },
    { key: "contacts", label: "Contacts" },
    { key: "projects", label: "Projects" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight text-foreground">Admin</h1>
        <button
          onClick={handleLogout}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Sign out
        </button>
      </header>

      {/* Tabs */}
      <div className="border-b border-border px-6">
        <nav className="flex gap-1">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
                tab === key
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-6 py-8">
        {tab === "reviews"  && <ReviewsTab  token={token} />}
        {tab === "contacts" && <ContactsTab token={token} />}
        {tab === "projects" && <ProjectsTab token={token} />}
      </main>
    </div>
  );
}
