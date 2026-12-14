"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  adminLogin, adminFetchReviews, adminUpdateReview, adminDeleteReview,
  adminFetchContacts, adminMarkContactRead,
  adminFetchProjects, adminUpdateProject, adminDeleteProject, adminCreateProject,
} from "@/lib/api";
import type { DbReview, DbContact, DbProject } from "@/types/api";

type Tab = "reviews" | "contacts" | "projects";

// ─── FileUploader — stores File locally, shows preview ───────────────────────

function FileUploader({
  label,
  file,
  existingUrl,
  onChange,
}: {
  label: string;
  file: File | null;
  existingUrl?: string;
  onChange: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrl = file ? URL.createObjectURL(file) : existingUrl ?? null;

  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div
        className="relative w-full rounded-lg border-2 border-dashed border-input bg-background px-3 py-4 text-center cursor-pointer hover:border-foreground/40 transition-colors"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) onChange(f);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onChange(f);
          }}
        />
        {previewUrl ? (
          <div className="flex items-center gap-3 justify-center">
            <img src={previewUrl} alt="preview" className="h-12 w-12 rounded-lg object-cover border border-border" />
            <div className="text-left">
              <p className="text-xs font-medium text-foreground">
                {file ? `${file.name}` : "Uploaded ✓"}
              </p>
              <p className="text-[10px] text-muted-foreground">Click to replace</p>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-xs font-medium text-foreground">Click or drag image here</p>
            <p className="text-[10px] text-muted-foreground mt-1">JPG, PNG, WebP, SVG · max 5 MB</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── LoginForm ────────────────────────────────────────────────────────────────

function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    const result = await adminLogin(username, password);
    setLoading(false);
    if (result.success) onLogin(result.data.token);
    else setError(result.error);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-8 shadow-lg">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Login</h1>
        {error && <p className="rounded-lg bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Username</label>
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <button type="submit" disabled={loading}
          className="w-full rounded-lg bg-foreground py-2 text-sm font-semibold text-background disabled:opacity-60">
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

// ─── ReviewsTab ───────────────────────────────────────────────────────────────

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
          <button key={f} onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1 text-xs font-medium capitalize transition-colors ${filter === f ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:border-foreground"}`}>
            {f}
          </button>
        ))}
      </div>

      {loading
        ? <p className="text-sm text-muted-foreground">Loading…</p>
        : reviews.length === 0
          ? <p className="text-sm text-muted-foreground">No reviews found.</p>
          : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-foreground">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.role} · {r.company}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.status === "accepted" ? "bg-green-500/10 text-green-600" : r.status === "rejected" ? "bg-red-500/10 text-red-500" : "bg-yellow-500/10 text-yellow-600"}`}>
                      {r.status}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                  <p className="text-sm text-foreground leading-relaxed">{r.text}</p>
                  <div className="flex gap-2 pt-1">
                    {r.status !== "accepted" && (
                      <button disabled={actionId === r.id} onClick={() => update(r.id, "accepted")}
                        className="rounded-lg bg-green-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50">Accept</button>
                    )}
                    {r.status !== "rejected" && (
                      <button disabled={actionId === r.id} onClick={() => update(r.id, "rejected")}
                        className="rounded-lg bg-yellow-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50">Reject</button>
                    )}
                    <button disabled={actionId === r.id} onClick={() => remove(r.id)}
                      className="rounded-lg bg-destructive px-3 py-1 text-xs font-medium text-white disabled:opacity-50">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
    </div>
  );
}

// ─── ContactsTab ──────────────────────────────────────────────────────────────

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
        <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnread(e.target.checked)} className="rounded" />
        Show unread only
      </label>

      {loading
        ? <p className="text-sm text-muted-foreground">Loading…</p>
        : contacts.length === 0
          ? <p className="text-sm text-muted-foreground">No contacts found.</p>
          : (
            <div className="space-y-3">
              {contacts.map((c) => (
                <div key={c.id} className={`rounded-xl border p-4 space-y-2 ${c.read ? "border-border bg-card" : "border-foreground/30 bg-card"}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-foreground">
                        {c.name}
                        {!c.read && <span className="ml-2 inline-block rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-nowrap">{new Date(c.created_at).toLocaleDateString()}</p>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{c.description}</p>
                  {(c.duration || c.budget) && (
                    <p className="text-xs text-muted-foreground">
                      {c.duration && `Duration: ${c.duration}`}{c.duration && c.budget && " · "}{c.budget && `Budget: ${c.budget}`}
                    </p>
                  )}
                  {!c.read && (
                    <button onClick={() => markRead(c.id)}
                      className="rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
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

// ─── ProjectsTab ──────────────────────────────────────────────────────────────

interface NewProjectForm {
  name: string;
  role: string;
  year: string;
  description: string;
  tech_stack: string;
  links: string;
  logoFile: File | null;
  previewFile: File | null;
}

const EMPTY_FORM: NewProjectForm = {
  name: "", role: "", year: new Date().getFullYear().toString(),
  description: "", tech_stack: "", links: "",
  logoFile: null, previewFile: null,
};

function ProjectsTab({ token }: { token: string }) {
  const [projects, setProjects]     = useState<DbProject[]>([]);
  const [loading, setLoading]       = useState(true);
  const [adding, setAdding]         = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError]   = useState("");
  const [form, setForm]             = useState<NewProjectForm>(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchProjects(token);
      setProjects(data);
    } catch (e: unknown) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const toggleVisible = async (p: DbProject) => {
    await adminUpdateProject(token, p.id, { visible: !p.visible });
    setProjects((prev) => prev.map((x) => (x.id === p.id ? { ...x, visible: !x.visible } : x)));
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this project permanently?")) return;
    await adminDeleteProject(token, id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAdd = async () => {
    setFormError("");
    if (!form.name.trim())        { setFormError("Name is required");        return; }
    if (!form.role.trim())        { setFormError("Role is required");        return; }
    if (!form.year.trim())        { setFormError("Year is required");        return; }
    if (!form.description.trim()) { setFormError("Description is required"); return; }

    setSubmitting(true);
    try {
      const result = await adminCreateProject(token, {
        name:        form.name.trim(),
        role:        form.role.trim(),
        year:        form.year.trim(),
        description: form.description.trim(),
        tech_stack:  form.tech_stack.split(",").map((t) => t.trim()).filter(Boolean),
        links:       form.links.split(",").map((l) => l.trim()).filter(Boolean),
        order_index: projects.length,
        visible:     true,
        logo:          form.logoFile,
        image_preview: form.previewFile,
      });

      if (!result.success) {
        setFormError(result.error ?? "Failed to create project");
        return;
      }

      setAdding(false);
      setForm(EMPTY_FORM);
      await load();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Failed to create project");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => { setAdding(!adding); setFormError(""); setForm(EMPTY_FORM); }}
        className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
      >
        {adding ? "Cancel" : "+ Add Project"}
      </button>

      {adding && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-foreground">New Project</h3>

          {formError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{formError}</p>
          )}

          {([
            { key: "name",  label: "Name *"  },
            { key: "role",  label: "Role *"  },
            { key: "year",  label: "Year *"  },
          ] as const).map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <label className="text-xs text-muted-foreground">{label}</label>
              <input
                type="text"
                value={form[key]}
                onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ))}

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Description *</label>
            <textarea rows={3} value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Tech stack (comma-separated)</label>
            <input type="text" value={form.tech_stack}
              onChange={(e) => setForm((p) => ({ ...p, tech_stack: e.target.value }))}
              placeholder="React, TypeScript, Tailwind"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Links (comma-separated URLs)</label>
            <input type="text" value={form.links}
              onChange={(e) => setForm((p) => ({ ...p, links: e.target.value }))}
              placeholder="https://myproject.com, https://github.com/..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>

          {/* File pickers — no separate upload, sent with the form */}
          <FileUploader
            label="Project Logo (shown on card)"
            file={form.logoFile}
            onChange={(f) => setForm((p) => ({ ...p, logoFile: f }))}
          />

          <FileUploader
            label="Project Preview Image (screenshot / mockup)"
            file={form.previewFile}
            onChange={(f) => setForm((p) => ({ ...p, previewFile: f }))}
          />

          <button
            onClick={handleAdd}
            disabled={submitting}
            className="w-full rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
          >
            {submitting ? "Creating…" : "Create Project"}
          </button>
        </div>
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
                <div className="flex items-center gap-3">
                  {p.logo_url ? (
                    <img src={p.logo_url} alt={p.name} className="h-10 w-10 rounded-xl object-cover border border-border flex-shrink-0" />
                  ) : (
                    <div className="h-10 w-10 rounded-xl bg-foreground flex items-center justify-center text-background text-sm font-bold flex-shrink-0">
                      {p.name.charAt(0)}
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.role} · {p.year}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs flex-shrink-0 ${p.visible ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}`}>
                  {p.visible ? "Visible" : "Hidden"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
              <div className="flex gap-2 pt-1">
                <button onClick={() => toggleVisible(p)}
                  className="rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                  {p.visible ? "Hide" : "Show"}
                </button>
                <button onClick={() => remove(p.id)}
                  className="rounded-lg bg-destructive px-3 py-1 text-xs text-white">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab]     = useState<Tab>("reviews");

  useEffect(() => {
    const saved = sessionStorage.getItem("admin_token");
    if (saved) setToken(saved);
  }, []);

  const handleLogin  = (t: string) => { sessionStorage.setItem("admin_token", t); setToken(t); };
  const handleLogout = () => { sessionStorage.removeItem("admin_token"); setToken(null); };

  if (!token) return <LoginForm onLogin={handleLogin} />;

  const TABS: { key: Tab; label: string }[] = [
    { key: "reviews",  label: "Reviews"  },
    { key: "contacts", label: "Contacts" },
    { key: "projects", label: "Projects" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight text-foreground">Admin</h1>
        <button onClick={handleLogout} className="text-xs text-muted-foreground hover:text-foreground">Sign out</button>
      </header>
      <div className="border-b border-border px-6">
        <nav className="flex gap-1">
          {TABS.map(({ key, label }) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${tab === key ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {label}
            </button>
          ))}
        </nav>
      </div>
      <main className="max-w-3xl mx-auto px-6 py-8">
        {tab === "reviews"  && <ReviewsTab  token={token} />}
        {tab === "contacts" && <ContactsTab token={token} />}
        {tab === "projects" && <ProjectsTab token={token} />}
      </main>
    </div>
  );
}