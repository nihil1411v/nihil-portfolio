"use client";

import { useEffect, useRef } from "react";

/**
 * Galaxy — interactive dot field background
 *
 * Performance highlights:
 * - Particles batched into a single canvas path per frame (no per-dot beginPath)
 * - Canvas = viewport only (fixed position), never full scroll height
 * - Mobile: static draw only, zero rAF loop
 * - Resize debounced at 150ms
 * - willChange: transform for GPU layer promotion
 * - Deterministic rand (seeded LCG) → same look every mount
 * - Scroll parallax: dots drift upward as user scrolls
 */

const DOT_RADIUS      = 1.4;
const CURSOR_RADIUS   = 80;
const REPEL_STRENGTH  = 2800;
const SPRING_K        = 0.048;
const DAMPING         = 0.80;
const DOT_CELL         = 72;   // one dot per ~72×72 px area
const SCROLL_EASE      = 0.06; // lerp factor per frame for smooth scroll tracking
const SCROLL_VEL_SCALE = 0.018; // how much scroll velocity disturbs particles
const SCROLL_TURB_X    = 0.9;  // horizontal scatter factor (makes movement feel organic)
const SCROLL_TURB_Y    = 0.5;  // vertical scatter factor

interface Particle {
  ox: number; oy: number;
  x:  number; y:  number;
  vx: number; vy: number;
}

function seededRand(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function buildParticles(w: number, h: number): Particle[] {
  const rand  = seededRand(42);
  const count = Math.round((w * h) / (DOT_CELL * DOT_CELL));
  return Array.from({ length: count }, () => {
    const ox = rand() * w;
    const oy = rand() * h;
    return { ox, oy, x: ox, y: oy, vx: 0, vy: 0 };
  });
}

function getAccentColor(): string {
  // The accent is too dark to read as dots on the dark background
  if (document.documentElement.classList.contains("dark")) return "hsl(240,1%,42%)";
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue("--accent")
      .trim();
    if (raw) {
      const parts = raw.split(/\s+/);
      if (parts.length === 3) {
        const darker = Math.max(0, parseFloat(parts[2]) - 25);
        return `hsl(${parts[0]},${parts[1]},${darker}%)`;
      }
      return `hsl(${raw.replace(/\s+/g, ",")})`;
    }
  } catch { /* ignore */ }
  return "hsl(240,1%,43%)";
}

export default function Galaxy() {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const mouseRef   = useRef({ x: -9999, y: -9999, active: false });
  const rafRef     = useRef<number>(0);
  const particles  = useRef<Particle[]>([]);
  const scrollTargetRef = useRef<number>(0); // raw scrollY target
  const scrollRef       = useRef<number>(0); // smoothly lerped value
  const scrollVelRef    = useRef<number>(0); // scroll velocity (delta per frame)
  const colorRef        = useRef<string>("hsl(240,1%,43%)");



  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    colorRef.current = getAccentColor();
    const isMobile = !window.matchMedia("(pointer: fine)").matches;

    // Keep scrollRef in sync
    const onScroll = () => {
      scrollTargetRef.current = window.scrollY;
      if (isMobile) {
        // Lerp manually for mobile since there's no rAF loop
        scrollRef.current += (scrollTargetRef.current - scrollRef.current) * 0.3;
        drawStatic();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Re-colour the dots when the theme toggles
    const themeObserver = new MutationObserver(() => {
      colorRef.current = getAccentColor();
      if (isMobile) drawStatic();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    function init() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width  = w;
      canvas!.height = h;
      particles.current = buildParticles(w, h);
      scrollTargetRef.current = window.scrollY;
      scrollRef.current       = window.scrollY;
      if (isMobile) drawStatic();
    }

    function drawStatic() {
      const { width: w, height: h } = canvas!;
      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = colorRef.current;
      ctx!.beginPath();
      for (const p of particles.current) {
        ctx!.moveTo(p.x + DOT_RADIUS, p.y);
        ctx!.arc(p.x, p.y, DOT_RADIUS, 0, Math.PI * 2);
      }
      ctx!.fill();
    }

    let resizeTimer: ReturnType<typeof setTimeout>;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(init, 150);
    }

    init();
    window.addEventListener("resize", onResize, { passive: true });

    if (isMobile) {
      return () => {
        clearTimeout(resizeTimer);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onScroll);
        themeObserver.disconnect();
      };
    }

    // Desktop interactive loop
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onMouseLeave = () => {
      mouseRef.current = { x: -9999, y: -9999, active: false };
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);

    function loop() {
      rafRef.current = requestAnimationFrame(loop);
      const { width: w, height: h } = canvas!;
      const { x: mx, y: my, active } = mouseRef.current;

      // Lerp scroll and derive instantaneous velocity
      const prevScroll    = scrollRef.current;
      scrollRef.current  += (scrollTargetRef.current - scrollRef.current) * SCROLL_EASE;
      scrollVelRef.current = scrollRef.current - prevScroll; // px moved this frame

      const sv = scrollVelRef.current; // shorthand

      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = colorRef.current;
      ctx!.beginPath();

      for (const p of particles.current) {
        // --- cursor repulsion ---
        if (active) {
          const dx   = p.x - mx;
          const dy   = p.y - my;
          const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (dist < CURSOR_RADIUS) {
            const force = Math.min(REPEL_STRENGTH / (dist * dist), 12);
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        // --- scroll turbulence: each particle gets a unique random kick ---
        // Use the particle's origin as a stable per-particle seed so the
        // direction feels organic and varied, not a uniform field shift.
        if (Math.abs(sv) > 0.05) {
          // deterministic but "random" per particle using origin coords as noise
          const nx = Math.sin(p.ox * 0.031 + p.oy * 0.017) * 0.5 + 0.5; // 0..1
          const ny = Math.cos(p.ox * 0.019 - p.oy * 0.023) * 0.5 + 0.5;
          p.vx += (nx - 0.5) * 2 * sv * SCROLL_VEL_SCALE * SCROLL_TURB_X;
          p.vy += ((ny - 0.5) * 2 * SCROLL_TURB_Y + 1) * sv * SCROLL_VEL_SCALE;
        }

        // --- spring back to origin + damping ---
        p.vx += (p.ox - p.x) * SPRING_K;
        p.vy += (p.oy - p.y) * SPRING_K;
        p.vx *= DAMPING;
        p.vy *= DAMPING;
        p.x  += p.vx;
        p.y  += p.vy;

        ctx!.moveTo(p.x + DOT_RADIUS, p.y);
        ctx!.arc(p.x, p.y, DOT_RADIUS, 0, Math.PI * 2);
      }
      ctx!.fill();
    }

    loop();

    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseleave", onMouseLeave);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position:      "fixed",
        inset:         0,
        width:         "100%",
        height:        "100%",
        display:       "block",
        pointerEvents: "none",
        willChange:    "transform",
      }}
    />
  );
}