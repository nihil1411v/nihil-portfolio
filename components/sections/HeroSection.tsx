"use client";

import { useEffect, useRef, useState } from "react";
import StaggerText from "@/components/StaggerText";

/**
 * HeroSection
 *
 * Part 1 — NIHIL letter-scatter: letters animate from scattered positions to center,
 *           then are driven by an rAF loop (direct DOM writes, zero React re-renders).
 * Part 2 — Text section with scroll-reveal fade-up animations.
 *
 * Performance:
 * - rAF loop drives transforms via direct style writes (no React state at 60fps)
 * - getBoundingClientRect() cached, re-computed only on resize (not per frame)
 * - Mobile (touch): no rAF loop at all — CSS fade only
 * - willChange set at mount, removed at unmount
 */

const LETTERS = "NIHIL".split("") as string[];

const SCATTER_OFFSETS = [
  { x: -180, y: -120, r: -25 },
  { x:  -60, y:  160, r:  15 },
  { x:    0, y: -200, r:   8 },
  { x:   80, y:  130, r: -18 },
  { x:  200, y:  -80, r:  22 },
] as const;

interface NoiseState {
  phase: number; blurPhase: number; scalePhase: number;
  speedX: number; speedY: number; speedBlur: number; speedScale: number;
  burstTimer: number; burstActive: boolean;
  burstX: number; burstY: number; burstBlur: number; burstDecay: number;
}

function makeNoiseState(): NoiseState {
  return {
    phase:       Math.random() * Math.PI * 2,
    blurPhase:   Math.random() * Math.PI * 2,
    scalePhase:  Math.random() * Math.PI * 2,
    speedX:      0.4 + Math.random() * 0.6,
    speedY:      0.3 + Math.random() * 0.5,
    speedBlur:   0.2 + Math.random() * 0.4,
    speedScale:  0.15 + Math.random() * 0.3,
    burstTimer:  Math.random() * 200,
    burstActive: false,
    burstX: 0, burstY: 0, burstBlur: 0, burstDecay: 0,
  };
}

export default function HeroSection() {
  const textSectionRef  = useRef<HTMLDivElement>(null);
  const letterRefs      = useRef<(HTMLSpanElement | null)[]>([]);
  const animFrameRef    = useRef<number | null>(null);
  const cursorPos       = useRef({ x: -9999, y: -9999 });
  const letterCenters   = useRef<{ cx: number; cy: number }[]>(
    Array(5).fill({ cx: 0, cy: 0 })
  );
  const noiseState = useRef<NoiseState[]>(
    Array.from({ length: 5 }, makeNoiseState)
  );

  const [lettersVisible, setLettersVisible] = useState(false);
  const [textVisible,    setTextVisible]    = useState(false);

  // Stagger-in letters after a short delay
  useEffect(() => {
    const t = setTimeout(() => setLettersVisible(true), 300);
    return () => clearTimeout(t);
  }, []);

  // Scroll-reveal observer for text section
  useEffect(() => {
    const el = textSectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setTextVisible(entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // rAF animation loop (desktop only)
  useEffect(() => {
    if (!lettersVisible) return;

    const isDesktop = window.matchMedia("(pointer: fine)").matches;

    letterRefs.current.forEach((el) => {
      if (el) el.style.willChange = "transform, opacity, filter";
    });

    if (!isDesktop) return;

    const cacheLetterCenters = () => {
      letterRefs.current.forEach((el, i) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        letterCenters.current[i] = {
          cx: rect.left + rect.width  / 2,
          cy: rect.top  + rect.height / 2,
        };
      });
    };

    cacheLetterCenters();
    window.addEventListener("resize", cacheLetterCenters, { passive: true });

    const REPEL_RADIUS    = 180;
    const BLUR_RADIUS     = 220;
    const MAX_CURSOR_BLUR = 5;
    const STRENGTH        = 0.45;

    const onMouseMove = (e: MouseEvent) => {
      cursorPos.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    let onScreen = true;
    const animate = () => {
      letterRefs.current.forEach((el, i) => {
        if (!el) return;
        const ns = noiseState.current[i];

        ns.phase      += 0.012 * ns.speedX;
        ns.blurPhase  += 0.009 * ns.speedBlur;
        ns.scalePhase += 0.007 * ns.speedScale;

        const autoX     = Math.sin(ns.phase) * 6 + Math.sin(ns.phase * 1.7) * 3;
        const autoY     = Math.cos(ns.phase * 0.9) * 4 + Math.sin(ns.phase * 2.1) * 2;
        const autoBlur  = (Math.sin(ns.blurPhase) * 0.5 + 0.5) * 3.5;
        const autoScale = 1 + Math.sin(ns.scalePhase) * 0.018;

        // Random burst
        ns.burstTimer--;
        if (ns.burstTimer <= 0 && !ns.burstActive) {
          ns.burstActive = true;
          ns.burstX      = (Math.random() - 0.5) * 28;
          ns.burstY      = (Math.random() - 0.5) * 20;
          ns.burstBlur   = 4 + Math.random() * 6;
          ns.burstDecay  = 1.0;
          ns.burstTimer  = 120 + Math.random() * 300;
        }

        let bx = 0, by = 0, bBlur = 0;
        if (ns.burstActive) {
          bx    = ns.burstX    * ns.burstDecay;
          by    = ns.burstY    * ns.burstDecay;
          bBlur = ns.burstBlur * ns.burstDecay;
          ns.burstDecay -= 0.035;
          if (ns.burstDecay <= 0) { ns.burstActive = false; ns.burstDecay = 0; }
        }

        // Cursor repel
        let cx = 0, cy = 0, cBlur = 0, cOpacity = 1;
        const { cx: ecx, cy: ecy } = letterCenters.current[i];
        const dx   = cursorPos.current.x - ecx;
        const dy   = cursorPos.current.y - ecy;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;

        if (dist < REPEL_RADIUS) {
          const force = (1 - dist / REPEL_RADIUS) * STRENGTH;
          cx = -dx * force * 0.6;
          cy = -dy * force * 0.6;
        }
        if (dist < BLUR_RADIUS) {
          const bf = 1 - dist / BLUR_RADIUS;
          cBlur    = bf * MAX_CURSOR_BLUR;
          cOpacity = 1 - bf * 0.3;
        }

        // Direct DOM writes — zero React re-renders
        el.style.transform = `translate(${autoX + bx + cx}px, ${autoY + by + cy}px) scale(${autoScale})`;
        el.style.filter    = `blur(${Math.max(autoBlur, bBlur, cBlur)}px)`;
        el.style.opacity   = String(cOpacity);
      });

      animFrameRef.current = onScreen ? requestAnimationFrame(animate) : null;
    };

    animFrameRef.current = requestAnimationFrame(animate);

    // Stop animating the letters once the hero has scrolled out of view
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && animFrameRef.current === null) {
        animFrameRef.current = requestAnimationFrame(animate);
      }
    });
    const hero = letterRefs.current[0]?.closest("section");
    if (hero) visibility.observe(hero);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      visibility.disconnect();
      window.removeEventListener("mousemove",  onMouseMove);
      window.removeEventListener("resize", cacheLetterCenters);
      letterRefs.current.forEach((el) => {
        if (el) el.style.willChange = "auto";
      });
    };
  }, [lettersVisible]);

  const fadeUp = (delay: number): React.CSSProperties => ({
    opacity:    textVisible ? 1 : 0,
    transform:  textVisible ? "translateY(0)" : "translateY(28px)",
    transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`,
  });

  return (
    <>
      {/* ── Part 1: NIHIL letter-scatter hero ── */}
      <section
        aria-label="Hero"
        className="relative flex h-screen w-full items-center justify-center bg-transparent"
      >
        <div
          className="relative flex items-center justify-center"
          aria-label="NIHIL"
          role="img"
        >
          {LETTERS.map((char, i) => {
            const { x, y, r } = SCATTER_OFFSETS[i];
            return (
              <span
                key={i}
                ref={(el) => { letterRefs.current[i] = el; }}
                style={{
                  display:       "inline-block",
                  fontFamily:    "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
                  fontSize:      "clamp(5rem, 14vw, 12rem)",
                  fontWeight:    300,
                  letterSpacing: "0.08em",
                  color:         "hsl(var(--foreground))",
                  textShadow:    "2px 4px 12px rgba(0,0,0,0.12), 0px 2px 4px rgba(0,0,0,0.08)",
                  opacity:       lettersVisible ? 1 : 0,
                  transform:     lettersVisible
                    ? undefined // rAF drives transforms after mount
                    : `translate(${x}px, ${y}px) rotate(${r}deg)`,
                  transition: lettersVisible
                    ? `opacity 0.7s cubic-bezier(0.22,1,0.36,1) ${0.1 + i * 0.08}s`
                    : `opacity 0.7s cubic-bezier(0.22,1,0.36,1) ${0.1 + i * 0.08}s, transform 0.9s cubic-bezier(0.22,1,0.36,1) ${0.1 + i * 0.08}s`,
                  lineHeight: 1,
                }}
              >
                {char}
              </span>
            );
          })}
        </div>

        {/* Bottom fade to white */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-[25%]"
          style={{ background: "linear-gradient(to bottom, transparent, hsl(var(--background)))" }}
        />
      </section>

      {/* ── Part 2: Text section ── */}
      <section
        ref={textSectionRef}
        aria-label="Introduction"
        className="relative flex min-h-screen items-center justify-center px-6 py-24 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 bottom-[-80px] w-[32%] select-none"
          style={fadeUp(0.5)}
        >
          <img
            src="/art/crow.webp"
            alt=""
            width={600}
            height={600}
            className="w-full object-contain"
            loading="lazy"
            decoding="async"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-full w-[40%] select-none"
          style={fadeUp(0.4)}
        >
          <img
            src="/art/branch.webp"
            alt=""
            className="h-full w-full object-cover object-left"
            loading="lazy"
            decoding="async"
            style={{
              maskImage:       "radial-gradient(ellipse 85% 80% at 70% 30%, black 30%, transparent 100%)",
              WebkitMaskImage: "radial-gradient(ellipse 85% 80% at 70% 30%, black 30%, transparent 100%)",
            }}
          />
        </div>

        <div className="relative mx-auto max-w-4xl text-center space-y-6">
          <div style={fadeUp(0)}>
            <StaggerText
              text="Building premium digital experiences that feel modern, perform fast, and help brands grow."
              as="h2"
              className="text-xl font-medium leading-relaxed tracking-tight text-foreground sm:text-2xl md:text-3xl"
            />
          </div>

          <div style={fadeUp(0.15)}>
            <div className="h-px w-16 bg-border mx-auto mb-6" />
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-foreground sm:text-base">
              Website Developer · Frontend &amp; Backend · Agentic SEO
            </p>
          </div>

          <div style={fadeUp(0.28)}>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-foreground">
              I design and build high-quality websites with strong UI, scalable
              structure, and a polished user experience that attracts real clients.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
