"use client";

import {
  useState, useRef, useEffect, useCallback,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { gsap } from "gsap";
import { Star } from "lucide-react";
import ScrollReveal from "@/components/ScrollReveal";
import { Review } from "@/types/project";
import { placeholderReviews } from "@/data/placeholder";

// ─── Types ──────────────────────────────────────────────────────
interface ReviewSectionProps { reviews?: Review[]; }
type FormStatus = "idle" | "loading" | "success" | "error";

// ─── Fan layout ─────────────────────────────────────────────────
const FAN = [
  { rotation: -16, x: -130, y: 28 },
  { rotation: 0,   x: 0,    y: -8  },
  { rotation: 16,  x: 130,  y: 28  },
];

// ─── Physics constants (real pendulum) ──────────────────────────
// All in pixels / seconds² to work with deltaTime
const G_PX_S2        = 980;   // ~gravity in px/s² (tuned for ~90px rope length)
const ANG_DAMP       = 0.992; // damping per frame at 60fps
const MAX_TILT_RAD   = 0.28;
const MOUSE_TILT_MAX = 0.14;

// ─── Responsive geometry hook ────────────────────────────────────
function useCardGeometry() {
  const [geo, setGeo] = useState({
    contW: 500, contH: 680, cardW: 320, ropeL: 88,
    ancX: 250, ancY: 36,
  });

  useEffect(() => {
    const update = () => {
      const vw      = window.innerWidth;
      const contW   = Math.min(500, vw - 32);
      const cardW   = Math.min(310, contW - 40);
      const ropeL   = 88;
      const contH   = 680;
      const ancX    = contW / 2;
      const ancY    = 36;
      setGeo({ contW, contH, cardW, ropeL, ancX, ancY });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return geo;
}

// ─── Shared folder tab ──────────────────────────────────────────
function FolderTab({
  label, sub, inverted, onClick,
}: {
  label: string; sub: string; inverted?: boolean; onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      className="focus:outline-none"
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 340, damping: 24 }}
    >
      <div
        style={{
          width: 148, height: 82,
          borderRadius: inverted ? "20px 20px 0 0" : "0 0 20px 20px",
          background: inverted ? "hsl(0 0% 96%)" : "hsl(0 0% 93%)",
          border: `1px solid ${inverted ? "hsl(240 1% 80%)" : "hsl(240 1% 83%)"}`,
          borderBottom: inverted ? `1px solid hsl(240 1% 80%)` : "none",
          borderTop:    inverted ? "none" : `1px solid hsl(240 1% 83%)`,
          boxShadow: inverted ? "0 -3px 12px rgba(0,0,0,0.06)" : "0 3px 12px rgba(0,0,0,0.06)",
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: inverted ? "flex-start" : "flex-end",
          paddingTop: inverted ? 12 : 0, paddingBottom: inverted ? 0 : 12,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            ...(inverted
              ? { bottom: 0, left: -5, right: -5, top: "auto" }
              : { top: 0, left: -5, right: -5, bottom: "auto" }),
            height: 10,
            borderRadius: inverted ? "0 0 6px 6px" : "6px 6px 0 0",
            background: inverted ? "hsl(0 0% 86%)" : "hsl(0 0% 86%)",
            border: `1px solid ${inverted ? "hsl(240 1% 78%)" : "hsl(240 1% 80%)"}`,
          }}
        />
        <span
          style={{
            fontSize: 9, fontWeight: 600, letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: inverted ? "hsl(240 1% 44%)" : "hsl(240 1% 44%)",
            marginTop: inverted ? 6 : 0, marginBottom: inverted ? 0 : 2,
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontSize: 9, fontWeight: 500, letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: inverted ? "hsl(240 1% 58%)" : "hsl(240 1% 58%)",
            marginTop: 2,
          }}
        >
          {sub}
        </span>
      </div>
    </motion.button>
  );
}

// ─── Review fan cards ────────────────────────────────────────────
function ReviewCards({
  reviews, onNext, page, totalPages,
}: {
  reviews: Review[]; onNext: () => void; page: number; totalPages: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    reviews.forEach((_, i) => {
      gsap.set(q(`.rv-card-${i}`), {
        rotation: FAN[i].rotation, x: FAN[i].x, y: FAN[i].y, scale: 0, opacity: 0,
      });
    });
    const ctx = gsap.context(() => {
      gsap.to(".rv-card", {
        scale: 1, opacity: 1, stagger: 0.08,
        ease: "elastic.out(1, 0.75)", delay: 0.1, duration: 1.1,
      });
    }, containerRef);
    return () => ctx.revert();
  }, [page]);

  const handleMouseEnter = (hovIdx: number) => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    reviews.forEach((_, i) => {
      const el = q(`.rv-card-${i}`);
      gsap.killTweensOf(el);
      if (i === hovIdx)
        gsap.to(el, { y: FAN[i].y - 14, scale: 1.04, opacity: 1, zIndex: 20, duration: 0.45, ease: "power2.out", overwrite: true });
      else
        gsap.to(el, { opacity: 0.38, scale: 0.97, duration: 0.4, ease: "power2.out", overwrite: true });
    });
  };

  const handleMouseLeave = () => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    reviews.forEach((_, i) => {
      const el = q(`.rv-card-${i}`);
      gsap.killTweensOf(el);
      gsap.to(el, {
        rotation: FAN[i].rotation, x: FAN[i].x, y: FAN[i].y,
        scale: 1, opacity: 1, zIndex: i === 1 ? 4 : 3,
        duration: 0.5, ease: "power3.out", overwrite: true,
      });
    });
  };

  return (
    <div className="flex flex-col items-center gap-0">
      <div
        ref={containerRef}
        className="relative flex items-center justify-center"
        style={{ width: "min(540px, 100vw - 32px)", height: 300 }}
      >
        {reviews.map((review, idx) => (
          <div
            key={`${review.id}-${page}`}
            className={`rv-card rv-card-${idx} absolute`}
            style={{
              width: 210, borderRadius: 20,
              background: "#ffffff", border: "1px solid hsl(240 1% 83%)",
              boxShadow: "0 6px 24px rgba(0,0,0,0.16)",
              zIndex: idx === 1 ? 4 : 3,
              willChange: "transform, opacity",
              padding: "18px 18px 20px", cursor: "default",
            }}
            onMouseEnter={() => handleMouseEnter(idx)}
            onMouseLeave={handleMouseLeave}
          >
            <div style={{ display: "flex", gap: 3, marginBottom: 10 }}>
              {Array.from({ length: review.rating }).map((_, i) => (
                <Star
                  key={i}
                  style={{
                    width: 12, height: 12,
                    fill: "var(--accent)",
                    color: "var(--accent)",
                  }}
                />
              ))}
            </div>
            <p style={{ fontSize: 12, lineHeight: 1.65, color: "hsl(240 1% 38%)", marginBottom: 13, letterSpacing: "0.01em" }}>
              &ldquo;{review.text}&rdquo;
            </p>
            <div>
              <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#121212", marginBottom: 2 }}>
                {review.name}
              </span>
              <span style={{ fontSize: 11, color: "hsl(240 1% 52%)" }}>
                {review.role}, {review.company}
              </span>
            </div>
          </div>
        ))}
      </div>
      <FolderTab label={`${page + 1} / ${totalPages}`} sub="Next →" onClick={onNext} />
    </div>
  );
}

// ─── TiltField ──────────────────────────────────────────────────
function TiltField({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      onMouseEnter={() => { if (ref.current) ref.current.style.transform = "translateY(-3px)"; }}
      onMouseLeave={() => { if (ref.current) ref.current.style.transform = "translateY(0px)"; }}
      style={{ transition: "transform 0.2s ease" }}
    >
      {children}
    </div>
  );
}

// ─── Dark floating input ─────────────────────────────────────────
function DarkFloatInput({ label, value, onChange, placeholder, error }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; error?: string;
}) {
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;
  return (
    <TiltField>
      <div
        className="relative"
        style={{ transition: "transform 0.2s ease" }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
        onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
      >
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={lifted ? (placeholder ?? "") : ""}
          className="w-full h-12 rounded-xl px-3.5 pt-4 pb-1 text-sm outline-none transition-colors placeholder:opacity-40"
          style={{
            background: "hsl(0 0% 97%)",
            border: `1px solid ${error ? "hsl(0 72% 40%)" : focused ? "hsl(0 0% 68%)" : "hsl(0 0% 86%)"}`,
            color: "#121212", fontFamily: "inherit",
          }}
        />
        <label
          className="pointer-events-none absolute left-3.5 transition-all duration-150 font-medium"
          style={{
            fontSize: lifted ? 9 : 12,
            top: lifted ? 5 : 14,
            letterSpacing: lifted ? "0.12em" : "0",
            textTransform: lifted ? "uppercase" : "none",
            color: error ? "hsl(0 72% 52%)" : "hsl(0 0% 45%)",
          }}
        >
          {label}
        </label>
        {error && <span className="mt-1 block text-[10px]" style={{ color: "hsl(0 72% 52%)" }}>{error}</span>}
      </div>
    </TiltField>
  );
}

// ─── Dark floating textarea ──────────────────────────────────────
function DarkFloatTextarea({ label, value, onChange, placeholder, error, maxLength }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; error?: string; maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;
  return (
    <TiltField>
      <div
        className="relative"
        style={{ transition: "transform 0.2s ease" }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
        onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
      >
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={lifted ? (placeholder ?? "") : ""}
          maxLength={maxLength}
          rows={3}
          className="w-full rounded-xl px-3.5 pt-6 pb-6 text-sm outline-none transition-colors resize-none placeholder:opacity-40"
          style={{
            background: "hsl(0 0% 97%)",
            border: `1px solid ${error ? "hsl(0 72% 40%)" : focused ? "hsl(0 0% 68%)" : "hsl(0 0% 86%)"}`,
            color: "#121212", fontFamily: "inherit",
          }}
        />
        <label
          className="pointer-events-none absolute left-3.5 transition-all duration-150 font-medium"
          style={{
            fontSize: lifted ? 9 : 12,
            top: lifted ? 5 : 14,
            letterSpacing: lifted ? "0.12em" : "0",
            textTransform: lifted ? "uppercase" : "none",
            color: error ? "hsl(0 72% 52%)" : "hsl(0 0% 45%)",
          }}
        >
          {label}
        </label>
        {maxLength && (
          <span
            className="absolute bottom-2.5 right-3 text-[9px]"
            style={{ color: value.length > maxLength * 0.9 ? "hsl(0 72% 52%)" : "hsl(0 0% 60%)" }}
          >
            {value.length}/{maxLength}
          </span>
        )}
        {error && <span className="mt-1 block text-[10px]" style={{ color: "hsl(0 72% 52%)" }}>{error}</span>}
      </div>
    </TiltField>
  );
}

// ─── Submit button ───────────────────────────────────────────────
function InvertedSubmitButton({ status }: { status: FormStatus }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setTilt({ x: (e.clientX - rect.left) / rect.width - 0.5, y: (e.clientY - rect.top) / rect.height - 0.5 });
  };

  const label =
    status === "loading" ? "Submitting…"
    : status === "success" ? "Submitted ✓"
    : status === "error"   ? "Try Again"
    : "Submit Review →";

  return (
    <motion.button
      ref={ref} type="submit"
      disabled={status === "loading" || status === "success"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setTilt({ x: 0, y: 0 }); }}
      onMouseMove={handleMouseMove}
      animate={{ rotateX: hovered ? -tilt.y * 8 : 0, rotateY: hovered ? tilt.x * 8 : 0, scale: hovered ? 1.03 : 1 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      style={{ transformStyle: "preserve-3d", width: "100%" }}
      className="relative overflow-hidden rounded-xl px-10 py-3.5 text-sm font-semibold tracking-wide disabled:opacity-50"
    >
      {/* Accent-coloured background */}
      <span
        className="pointer-events-none absolute inset-0 rounded-xl"
        style={{ background: "var(--accent)" }}
      />
      <motion.span
        className="pointer-events-none absolute inset-0"
        style={{ background: "rgba(255,255,255,0.15)", skewX: -20 }}
        initial={{ x: "-100%" }} animate={{ x: hovered ? "100%" : "-100%" }}
        transition={{ duration: 0.42, ease: "easeOut" }}
      />
      <span className="relative z-10 text-[#121212] font-bold">{label}</span>
    </motion.button>
  );
}

// ─── Realistic Physics Hanging Submit Card ───────────────────────
//
//  True pendulum ODE integrated with deltaTime so the motion is
//  frame-rate independent and feels physically correct.
//
//  Gravity sources (blended):
//   1. Device orientation (gyroscope) — tilting the device shifts
//      the equilibrium, just like a real hanging object.
//   2. Mouse position (desktop fallback) — horizontal cursor offset
//      creates a gentle equilibrium lean.
//
//  The initial swing angle is small (0.08 rad ≈ 4.6°) so the card
//  enters with a subtle natural settle rather than a dramatic swing.
//
function HangingSubmitCard({ onDone }: { onDone: () => void }) {
  const geo = useCardGeometry();
  const { contW, contH, cardW, ropeL, ancX, ancY } = geo;

  const [submitted, setSubmitted]   = useState(false);
  const [form, setForm]             = useState({ name: "", role: "", company: "", text: "", rating: 0 });
  const [errors, setErrors]         = useState<Record<string, string>>({});
  const [status, setStatus]         = useState<FormStatus>("idle");
  const [serverError, setServerError] = useState("");
  const [needsMotionPermission, setNeedsMotionPermission] = useState(false);

  // ── Pendulum state (mutable refs for RAF) ─────────────────────
  const phys = useRef({ theta: 0.08, omega: 0.0, dragging: false });
  const tiltTarget = useRef(0);   // raw target from device/mouse
  const tiltSmooth = useRef(0);   // low-pass smoothed
  const lastTime   = useRef<number | null>(null);

  const [snap, setSnap] = useState(() => ({
    x:     ancX + ropeL * Math.sin(0.08),
    y:     ancY + ropeL * Math.cos(0.08),
    theta: 0.08,
  }));

  const rafRef   = useRef<number>(0);
  const outerRef = useRef<HTMLDivElement>(null);

  // ── Motion / mouse listeners ──────────────────────────────────
  useEffect(() => {
    let gyroActive = false;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      gyroActive = true;
      const gamma = e.gamma ?? 0; // left/right tilt (phone) / left/right roll (laptop lid open)
      const beta  = e.beta  ?? 0; // forward/back tilt
      // Laptops lying flat: gamma is the left/right tilt when lid is open (~vertical screen)
      // Weight gamma heavily for left/right pendulum swing
      const raw   = (gamma / 90) * MAX_TILT_RAD + (beta / 180) * MAX_TILT_RAD * 0.08;
      tiltTarget.current = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, raw));
    };

    const handleMouse = (e: MouseEvent) => {
      if (gyroActive) return;
      const norm = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
      tiltTarget.current = norm * MOUSE_TILT_MAX;
    };

    type DOEWithPermission = typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    const DOE = DeviceOrientationEvent as DOEWithPermission;

    if (typeof DOE.requestPermission === "function") {
      setNeedsMotionPermission(true);
    } else {
      window.addEventListener("deviceorientation", handleOrientation, true);
    }
    window.addEventListener("mousemove", handleMouse, { passive: true });

    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
      window.removeEventListener("mousemove", handleMouse);
    };
  }, []);

  const requestMotionPermission = async () => {
    type DOEWithPermission = typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    const DOE = DeviceOrientationEvent as DOEWithPermission;
    if (typeof DOE.requestPermission !== "function") return;
    const result = await DOE.requestPermission();
    if (result === "granted") {
      setNeedsMotionPermission(false);
      window.addEventListener("deviceorientation", (e: DeviceOrientationEvent) => {
        const gamma = e.gamma ?? 0;
        const beta  = e.beta  ?? 0;
        const raw   = (gamma / 90) * MAX_TILT_RAD + (beta / 180) * MAX_TILT_RAD * 0.08;
        tiltTarget.current = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, raw));
      }, true);
    }
  };

  // ── Pendulum RAF loop — deltaTime based ───────────────────────
  useEffect(() => {
    let alive = true;
    lastTime.current = null;

    const tick = (now: number) => {
      if (!alive) return;
      const p = phys.current;

      if (!p.dragging) {
        const dt = lastTime.current !== null
          ? Math.min((now - lastTime.current) / 1000, 0.033) // cap at ~30fps delta
          : 1 / 60;
        lastTime.current = now;

        // Low-pass smooth tilt (τ ≈ 0.18s)
        tiltSmooth.current += (tiltTarget.current - tiltSmooth.current) * (1 - Math.exp(-dt / 0.18));

        const eq     = tiltSmooth.current;
        const alpha  = -(G_PX_S2 / ropeL) * Math.sin(p.theta - eq);
        // Frame-rate independent damping: damp^(dt*60)
        const damp   = Math.pow(ANG_DAMP, dt * 60);
        p.omega      = (p.omega + alpha * dt) * damp;
        p.theta     += p.omega * dt;
        // Clamp so card can't spin over the anchor
        p.theta      = Math.max(-Math.PI * 0.45, Math.min(Math.PI * 0.45, p.theta));
      }

      setSnap({
        x:     ancX + ropeL * Math.sin(p.theta),
        y:     ancY + ropeL * Math.cos(p.theta),
        theta: p.theta,
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(rafRef.current); };
  }, [ancX, ancY, ropeL]);

  // ── Drag (atan2 angle tracking) ───────────────────────────────
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (["INPUT","TEXTAREA","BUTTON","LABEL","SELECT"].includes(tag)) return;
    const rect = outerRef.current?.getBoundingClientRect();
    if (!rect) return;
    phys.current.dragging = true;
    phys.current.omega    = 0;
    phys.current.theta    = Math.atan2(
      e.clientX - rect.left - ancX,
      e.clientY - rect.top  - ancY,
    );
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!phys.current.dragging || !outerRef.current) return;
    const rect  = outerRef.current.getBoundingClientRect();
    const newTh = Math.atan2(
      e.clientX - rect.left - ancX,
      e.clientY - rect.top  - ancY,
    );
    phys.current.omega = (newTh - phys.current.theta) * 0.55;
    phys.current.theta = newTh;
  };

  const onPointerUp = () => { phys.current.dragging = false; };

  // ── Form ──────────────────────────────────────────────────────
  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim())              e.name    = "Required";
    else if (form.name.length > 100)    e.name    = "Max 100 chars";
    if (!form.role.trim())              e.role    = "Required";
    else if (form.role.length > 100)    e.role    = "Max 100 chars";
    if (!form.company.trim())           e.company = "Required";
    else if (form.company.length > 100) e.company = "Max 100 chars";
    if (form.text.length < 10)          e.text    = "At least 10 characters";
    else if (form.text.length > 1000)   e.text    = "Max 1000 chars";
    if (!form.rating)                   e.rating  = "Please rate";
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setStatus("loading");
    setServerError("");
    try {
      const res  = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error || "Something went wrong.");
        setStatus("error");
        setTimeout(() => setStatus("idle"), 3000);
      } else {
        setStatus("success");
        setSubmitted(true);
      }
    } catch {
      setServerError("Network error. Please check your connection.");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
    }
  };

  // ── Rope catenary bezier ──────────────────────────────────────
  const { x: cardX, y: cardY, theta } = snap;
  const absTh  = Math.abs(theta);
  const sagAmt = Math.sin(absTh) * ropeL * 0.28;
  const midX   = (ancX + cardX) / 2;
  const midY   = (ancY + cardY) / 2;
  const ropeD  = Math.sqrt((cardX - ancX) ** 2 + (cardY - ancY) ** 2);
  const perpX  = ropeD > 0 ? -(cardY - ancY) / ropeD * sagAmt : 0;
  const perpY  = ropeD > 0 ?  (cardX - ancX) / ropeD * sagAmt + sagAmt * 0.5 : sagAmt;
  const cp1X   = midX + perpX * 0.7;
  const cp1Y   = midY + perpY * 0.7;
  const cp2X   = midX + perpX * 0.3;
  const cp2Y   = midY + perpY * 0.3;
  const cardAngle = (theta * 180) / Math.PI;

  return (
    // ── Outer: in normal doc flow so it scrolls with the page ──
    <div
      style={{
        position: "relative",
        width: contW,
        height: contH,
        maxWidth: "100%",
        margin: "0 auto",
      }}
    >
      {/* ── Rope SVG ──────────────────────────────────────────── */}
      <svg
        style={{
          position: "absolute", inset: 0,
          width: "100%", height: "100%",
          overflow: "visible", pointerEvents: "none", zIndex: 30,
        }}
      >
        {/* Shadow */}
        <path
          d={`M ${ancX} ${ancY} C ${cp1X+1} ${cp1Y+2} ${cp2X+1} ${cp2Y+2} ${cardX} ${cardY}`}
          stroke="rgba(0,0,0,0.12)" strokeWidth="3" fill="none" strokeLinecap="round"
        />
        {/* Rope */}
        <path
          d={`M ${ancX} ${ancY} C ${cp1X} ${cp1Y} ${cp2X} ${cp2Y} ${cardX} ${cardY}`}
          stroke="#9a9a9a" strokeWidth="1.5" fill="none" strokeLinecap="round"
        />
        {/* Anchor */}
        <circle cx={ancX} cy={ancY} r={8}   fill="#b8b8b8" />
        <circle cx={ancX} cy={ancY} r={4.5} fill="#f5f5f5" />
        <circle cx={ancX} cy={ancY} r={2}   fill="#909090" />
        <line x1={ancX-3} y1={ancY} x2={ancX+3} y2={ancY} stroke="#7a7a7a" strokeWidth="0.8" />
        <line x1={ancX} y1={ancY-3} x2={ancX} y2={ancY+3} stroke="#7a7a7a" strokeWidth="0.8" />
      </svg>

      {/* ── iOS motion permission badge ───────────────────────── */}
      <AnimatePresence>
        {needsMotionPermission && (
          <motion.button
            key="motion-badge"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            onClick={requestMotionPermission}
            style={{
              position: "absolute",
              top: ancY + ropeL + 16,
              left: "50%", transform: "translateX(-50%)",
              zIndex: 40, cursor: "pointer",
              background: "rgba(255,255,255,0.92)",
              border: "1px solid var(--accent)",
              borderRadius: 20,
              padding: "5px 14px",
              display: "flex", alignItems: "center", gap: 6,
            }}
          >
            <span style={{ fontSize: 13 }}>📡</span>
            <span style={{
              fontSize: 9, fontWeight: 600, letterSpacing: "0.14em",
              textTransform: "uppercase", color: "var(--accent)",
            }}>
              Enable motion
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Drag surface ──────────────────────────────────────── */}
      <div
        ref={outerRef}
        style={{ position: "absolute", inset: 0 }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {/* ── Hanging card ──────────────────────────────────── */}
        <div
          data-cursor-dark
          onPointerDown={onPointerDown}
          style={{
            position: "absolute",
            left:  cardX - cardW / 2,
            top:   cardY,
            width: cardW,
            borderRadius: 20,
            background: "#ffffff",
            border: "1px solid hsl(240 1% 83%)",
            boxShadow: "0 24px 80px rgba(0,0,0,0.10), 0 8px 24px rgba(0,0,0,0.06)",
            padding: "20px 22px 22px",
            transformOrigin: `${cardW / 2}px 0px`,
            transform: `rotate(${cardAngle}deg)`,
            cursor: phys.current.dragging ? "grabbing" : "grab",
            userSelect: "none",
            zIndex: 20,
            willChange: "transform, left, top",
            touchAction: "none",
          }}
        >
          {/* Clip mount */}
          <div style={{
            position: "absolute", top: -14, left: "50%",
            transform: "translateX(-50%)",
            width: 28, height: 18,
            background: "hsl(0 0% 82%)",
            borderRadius: "6px 6px 0 0",
            border: "1px solid hsl(0 0% 72%)",
            borderBottom: "none",
          }} />
          <div style={{
            position: "absolute", top: -7, left: "50%",
            transform: "translateX(-50%)",
            width: 9, height: 9,
            background: "hsl(0 0% 70%)",
            borderRadius: "50%",
            border: "1px solid hsl(0 0% 58%)",
            boxShadow: "inset 0 1px 3px rgba(0,0,0,0.15)",
          }} />

          {/* Drag handle */}
          <div className="mb-3 flex justify-center">
            <div style={{ width: 32, height: 3, borderRadius: 2, background: "hsl(0 0% 82%)" }} />
          </div>

          <AnimatePresence mode="wait">
            {submitted ? (
              /* ── Success ─────────────────────────── */
              <motion.div
                key="success"
                className="flex flex-col items-center gap-4 py-6 text-center"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 22 }}
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }}
                  style={{
                    width: 52, height: 52, borderRadius: "50%",
                    background: "var(--accent)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}
                >
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                    <path d="M4 11.5l5 5 9-9" stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </motion.div>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: "#121212", marginBottom: 6 }}>Thank you!</h3>
                  <p style={{ fontSize: 11, lineHeight: 1.6, color: "hsl(0 0% 42%)" }}>
                    Your review is pending approval.<br />We appreciate your time.
                  </p>
                </div>
                <button
                  onClick={onDone}
                  style={{
                    marginTop: 4, borderRadius: 12, border: "1px solid hsl(0 0% 80%)",
                    padding: "8px 20px", fontSize: 10, fontWeight: 600,
                    letterSpacing: "0.12em", textTransform: "uppercase",
                    color: "hsl(0 0% 40%)", background: "transparent", cursor: "pointer",
                  }}
                >
                  Close ↑
                </button>
              </motion.div>
            ) : (
              /* ── Form ────────────────────────────── */
              <motion.div
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28 }}
              >
                <div style={{ marginBottom: 14 }}>
                  <span style={{
                    display: "block", fontSize: 9, fontWeight: 600,
                    letterSpacing: "0.2em", textTransform: "uppercase",
                    color: "hsl(0 0% 44%)", marginBottom: 4,
                  }}>
                    Share your experience
                  </span>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: "#121212" }}>
                    Leave a review.
                  </h3>
                </div>

                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 9 }}>

                  {/* ── Star rating — accent colour ── */}
                  <div
                    style={{
                      display: "flex", height: 46, alignItems: "center",
                      justifyContent: "space-between", borderRadius: 12,
                      border: `1px solid ${errors.rating ? "rgba(220,38,38,0.5)" : "hsl(0 0% 86%)"}`,
                      background: "hsl(0 0% 97%)", padding: "0 14px",
                    }}
                  >
                    <span style={{
                      fontSize: 11, fontWeight: 500,
                      color: errors.rating ? "hsl(0 72% 62%)" : "hsl(0 0% 42%)",
                    }}>
                      {form.rating > 0 ? "Rating" : "Your rating *"}
                    </span>
                    <div style={{ display: "flex", gap: 5 }}>
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = form.rating >= star;
                        return (
                          <button
                            key={star} type="button"
                            onClick={() => setForm((f) => ({ ...f, rating: star }))}
                            style={{
                              padding: 2, border: "none", background: "none", cursor: "pointer",
                              transform: active ? "scale(1.25)" : "scale(1)",
                              transition: "transform 0.14s ease",
                            }}
                          >
                            <Star
                              style={{
                                width: 15, height: 15,
                                fill:  active ? "var(--accent)" : "none",
                                color: active ? "var(--accent)" : "color-mix(in srgb, var(--accent) 30%, transparent)",
                                filter: active
                                  ? "drop-shadow(0 0 5px color-mix(in srgb, var(--accent) 60%, transparent))"
                                  : "none",
                                transition: "all 0.15s ease",
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {[
                    { key: "name",    label: "Full name",  placeholder: "Your name"       },
                    { key: "role",    label: "Role",       placeholder: "e.g. Founder"    },
                    { key: "company", label: "Company",    placeholder: "e.g. Pixel Labs" },
                  ].map(({ key, label, placeholder }) => (
                    <DarkFloatInput
                      key={key}
                      label={label}
                      value={form[key as keyof typeof form] as string}
                      onChange={(v) => setForm((f) => ({ ...f, [key]: v }))}
                      placeholder={placeholder}
                      error={errors[key]}
                    />
                  ))}

                  <DarkFloatTextarea
                    label="Review"
                    value={form.text}
                    onChange={(v) => setForm((f) => ({ ...f, text: v }))}
                    placeholder="Tell us about your experience…"
                    error={errors.text}
                    maxLength={1000}
                  />

                  {serverError && (
                    <p style={{
                      borderRadius: 12, padding: "10px 14px", fontSize: 11,
                      background: "hsl(0 72% 96%)", color: "hsl(0 72% 40%)",
                      border: "1px solid hsl(0 72% 85%)",
                    }}>
                      {serverError}
                    </p>
                  )}

                  <InvertedSubmitButton status={status} />

                  <p style={{
                    textAlign: "center", fontSize: 9, textTransform: "uppercase",
                    letterSpacing: "0.12em", color: "hsl(0 0% 58%)",
                  }}>
                    Reviews are moderated before publishing.
                  </p>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ─── Main section ────────────────────────────────────────────────
const ReviewSection = ({ reviews = placeholderReviews }: ReviewSectionProps) => {
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [submitOpen,  setSubmitOpen]  = useState(false);
  const [page,        setPage]        = useState(0);

  const perPage        = 3;
  const totalPages     = Math.ceil(reviews.length / perPage);
  const currentReviews = reviews.slice(page * perPage, page * perPage + perPage);
  const handleNext     = () => setPage((p) => (p + 1) % totalPages);

  const toggleReviews = () => {
    if (!reviewsOpen) setPage(0);
    setReviewsOpen((v) => !v);
  };

  return (
    <section
      id="reviews"
      className="relative px-6 py-32"
      // Remove overflow-hidden — it was clipping the hanging card on small screens
      style={{ overflowX: "clip" }}
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 select-none"
        style={{
          backgroundImage: "url('/image_16_9.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.18,
          mixBlendMode: "multiply",
        }}
      />

      <div className="relative z-10 mx-auto max-w-4xl">
        <ScrollReveal>
          <span className="mb-4 block text-sm font-medium uppercase tracking-[0.3em] text-muted-foreground">
            Client Reviews
          </span>
        </ScrollReveal>
        <ScrollReveal delay={0.1}>
          <h2 className="mb-16 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Words from partners.
          </h2>
        </ScrollReveal>

        <div className="flex justify-center">
          <div className="flex flex-col items-center w-full">

            {/* Reviews tab */}
            <FolderTab
              label="Reviews"
              sub={reviewsOpen ? "Click to close" : "Click to open"}
              onClick={toggleReviews}
            />

            <AnimatePresence>
              {reviewsOpen && (
                <motion.div
                  key={`reviews-${page}`}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="w-full flex justify-center"
                >
                  <ReviewCards
                    reviews={currentReviews}
                    onNext={handleNext}
                    page={page}
                    totalPages={totalPages}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div style={{ height: reviewsOpen ? 16 : 10 }} />

            {/* Submit tab */}
            <FolderTab
              label="Submit"
              sub={submitOpen ? "Close ↑" : "Leave a review"}
              inverted
              onClick={() => setSubmitOpen((v) => !v)}
            />

            <AnimatePresence>
              {submitOpen && (
                <motion.div
                  key="submit"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="w-full flex justify-center"
                >
                  <HangingSubmitCard onDone={() => setSubmitOpen(false)} />
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </div>
      </div>
    </section>
  );
};

export default ReviewSection;