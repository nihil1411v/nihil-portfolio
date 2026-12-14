"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  motion,
  useMotionValue,
  useTransform,
  useScroll,
  type PanInfo,
  AnimatePresence,
} from "framer-motion";
import { gsap } from "gsap";
import ScrollReveal from "@/components/ScrollReveal";
import { Skeleton } from "@/components/ui/skeleton";
import { Project } from "@/types/project";
import { placeholderProjects } from "@/data/placeholder";

interface WorkSectionProps {
  projects?: Project[];
  isLoading?: boolean;
}

// ─── Fan layout for BounceCards ───────────────────────────────────────────────

// Cards fan out around the middle one. `spacing` shrinks on narrow screens.
const getFanProps = (count: number, spacing: number) =>
  Array.from({ length: count }, (_, i) => {
    const t = i - (count - 1) / 2;
    return { rotation: t * 6, x: t * spacing, y: t * t * 4 - 6 };
  });

// ─── BounceCards ─────────────────────────────────────────────────────────────

const PAGE_SIZE = 5;

function BounceCards({
  projects,
  onSelect,
}: {
  projects: Project[];
  onSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(760);

  // Card size and spacing follow the available width so the fan fits phones too
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totalPages = Math.ceil(projects.length / PAGE_SIZE);
  const pageProjects = projects.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const cardW = width < 520 ? 168 : 200;
  const cardH = Math.round(cardW * 1.3);
  const spacing =
    pageProjects.length > 1
      ? Math.min(125, (width - cardW - 32) / (pageProjects.length - 1))
      : 0;
  const fanProps = getFanProps(pageProjects.length, spacing);

  const runEntrance = (q: ReturnType<typeof gsap.utils.selector>) => {
    pageProjects.forEach((_, i) => gsap.killTweensOf(q(`.bc-card-${i}`)));
    pageProjects.forEach((_, i) => {
      gsap.set(q(`.bc-card-${i}`), {
        rotation: fanProps[i].rotation,
        x: fanProps[i].x,
        y: fanProps[i].y,
        scale: 0,
        opacity: 0,
        zIndex: i,
      });
    });
    pageProjects.forEach((_, i) => {
      gsap.to(q(`.bc-card-${i}`), {
        scale: 1,
        opacity: 1,
        delay: 0.05 + i * 0.08,
        duration: 1.1,
        ease: "elastic.out(1, 0.75)",
      });
    });
  };

  useLayoutEffect(() => {
    if (!containerRef.current || pageProjects.length === 0) return;
    const q = gsap.utils.selector(containerRef);
    runEntrance(q);
    return () => {
      pageProjects.forEach((_, i) => gsap.killTweensOf(q(`.bc-card-${i}`)));
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageProjects.map((p) => p.id).join(","), cardW, Math.round(spacing)]);

  const goTo = (next: number) => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    // Exit current cards
    pageProjects.forEach((_, i) => {
      gsap.killTweensOf(q(`.bc-card-${i}`));
      gsap.to(q(`.bc-card-${i}`), {
        scale: 0,
        opacity: 0,
        duration: 0.25,
        ease: "power2.in",
        delay: i * 0.03,
      });
    });
    setTimeout(() => setPage(next), pageProjects.length * 30 + 280);
  };

  const handleMouseEnter = (hovIdx: number) => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    const push = Math.min(70, spacing * 0.6);
    pageProjects.forEach((_, i) => {
      const el = q(`.bc-card-${i}`);
      gsap.killTweensOf(el);
      const base = fanProps[i];
      if (i === hovIdx) {
        gsap.to(el, { rotation: 0, x: base.x, y: base.y - 18, scale: 1.05, opacity: 1, zIndex: 20, duration: 0.4, ease: "power3.out", overwrite: true });
      } else {
        gsap.to(el, { rotation: base.rotation, x: base.x + (i < hovIdx ? -push : push), y: base.y, scale: 0.96, opacity: 1, zIndex: i, duration: 0.4, ease: "power3.out", delay: Math.abs(hovIdx - i) * 0.035, overwrite: true });
      }
    });
  };

  const handleMouseLeave = () => {
    if (!containerRef.current) return;
    const q = gsap.utils.selector(containerRef);
    pageProjects.forEach((_, i) => {
      const el = q(`.bc-card-${i}`);
      gsap.killTweensOf(el);
      gsap.to(el, { rotation: fanProps[i].rotation, x: fanProps[i].x, y: fanProps[i].y, scale: 1, opacity: 1, zIndex: i, duration: 0.4, ease: "power3.out", overwrite: true });
    });
  };

  const navBtn = (disabled: boolean): React.CSSProperties => ({
    width: 40,
    height: 40,
    borderRadius: "50%",
    border: "1.5px solid hsl(var(--border))",
    background: disabled ? "transparent" : "hsl(var(--foreground))",
    color: disabled ? "hsl(var(--muted-foreground))" : "hsl(var(--background))",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: disabled ? "not-allowed" : "pointer",
    fontSize: 18,
    transition: "all 0.2s",
  });

  return (
    <div className="flex flex-col items-center gap-10">
      <div
        ref={containerRef}
        className="relative mx-auto flex w-full max-w-[760px] items-center justify-center"
        style={{ height: cardH + 90 }}
      >
        {pageProjects.map((project, idx) => (
          <div
            key={project.id}
            role="button"
            tabIndex={0}
            aria-label={`Open ${project.name}`}
            className={`bc-card bc-card-${idx} absolute cursor-pointer`}
            style={{
              width: cardW,
              height: cardH,
              borderRadius: 22,
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              boxShadow: "0 6px 28px rgba(0,0,0,0.18)",
              zIndex: idx,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              justifyContent: "space-between",
              padding: 22,
              willChange: "transform",
              opacity: 0,
            }}
            onMouseEnter={() => handleMouseEnter(idx)}
            onMouseLeave={handleMouseLeave}
            onClick={() => onSelect(project.id)}
            onKeyDown={(e) => e.key === "Enter" && onSelect(project.id)}
          >
            <div style={{ width: 52, height: 52, borderRadius: 13, background: "hsl(var(--foreground))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 700, color: "hsl(var(--background))", flexShrink: 0, overflow: "hidden" }}>
              {project.logoUrl ? (
                <img src={project.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 13 }} />
              ) : (
                project.name.charAt(0)
              )}
            </div>
            <div style={{ textAlign: "left", maxWidth: "100%" }}>
              <p style={{ fontSize: 15, fontWeight: 600, color: "hsl(var(--foreground))", marginBottom: 4, lineHeight: 1.25 }}>{project.name}</p>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 2 }}>{project.year}</p>
              <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>{project.role}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination controls */}
      {totalPages > 1 && (
        <div className="flex items-center gap-6">
          <button onClick={() => goTo(page - 1)} disabled={page === 0} style={navBtn(page === 0)} aria-label="Previous projects">
            ←
          </button>

          {/* Dot indicators */}
          <div className="flex items-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => i !== page && goTo(i)}
                style={{
                  width: i === page ? 20 : 6,
                  height: 6,
                  borderRadius: 99,
                  background: i === page ? "hsl(var(--foreground))" : "hsl(var(--border))",
                  border: "none",
                  cursor: i === page ? "default" : "pointer",
                  padding: 0,
                  transition: "all 0.25s",
                }}
                aria-label={`Page ${i + 1}`}
              />
            ))}
          </div>

          <button onClick={() => goTo(page + 1)} disabled={page === totalPages - 1} style={navBtn(page === totalPages - 1)} aria-label="Next projects">
            →
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Preview image ───────────────────────────────────────────────────────────

// Shows the fallback instead of a broken-image icon when the saved address fails.
function PreviewImage({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string;
  alt: string;
  className: string;
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // the image may have failed before React was ready to hear the error event
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (!src || failed) return <>{fallback}</>;
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

// ─── Phone project list ──────────────────────────────────────────────────────

// Phones get a swipeable row with native scrolling: every photo and name stays visible.
function MobileProjects({
  projects,
  onSelect,
}: {
  projects: Project[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-4 [scrollbar-width:none]">
      {projects.map((project) => (
        <button
          key={project.id}
          type="button"
          onClick={() => onSelect(project.id)}
          className="flex w-[78vw] max-w-[320px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card text-left"
        >
          <span className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-secondary">
            <PreviewImage
              src={project.imagePreview}
              alt={`${project.name} preview`}
              className="h-full w-full object-cover object-top"
              fallback={<span className="text-5xl font-bold text-muted-foreground">{project.name.charAt(0)}</span>}
            />
          </span>
          <span className="flex items-center gap-3 p-4">
            {project.logoUrl && (
              <img src={project.logoUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
            )}
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold text-foreground">{project.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {project.role} · {project.year}
              </span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Pick the project's website: prefer a link that looks like a live site over a repo link
function getSiteUrl(project: Project): string | undefined {
  const links = project.links ?? [];
  const link =
    links.find((l) => /live|site|web|demo|visit/i.test(l.label)) ??
    links.find((l) => !/git|source|code|repo/i.test(l.label + l.url)) ??
    links[0];
  if (!link?.url) return undefined;
  return /^https?:\/\//i.test(link.url) ? link.url : `https://${link.url}`;
}

const accentStrip = {
  height: 6,
  flexShrink: 0,
  background: "linear-gradient(90deg, hsl(var(--foreground)) 0%, hsl(var(--foreground) / 0.25) 100%)",
} as const;

const eyebrow = "text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground";

// ─── Detail card content ──────────────────────────────────────────────────────

function DetailCardContent({ layer, project }: { layer: string; project: Project }) {
  const siteUrl = getSiteUrl(project);
  const openSite = () => {
    if (siteUrl) window.open(siteUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="flex h-full w-full select-none flex-col overflow-hidden rounded-3xl border border-border bg-card text-card-foreground"
      style={{ boxShadow: "0 8px 20px -10px rgba(0,0,0,0.28)" }}
    >
      <div style={accentStrip} />

      {/* ── INTRO ── */}
      {layer === "intro" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 pb-6 pt-4 text-center">
          <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-foreground text-3xl font-extrabold text-background shadow-lg">
            {project.logoUrl ? (
              <img src={project.logoUrl} alt={project.name} draggable={false} className="h-full w-full object-cover" />
            ) : (
              project.name.charAt(0)
            )}
          </div>
          <div>
            <h3 className="mb-2 text-2xl font-bold leading-tight tracking-tight text-foreground">{project.name}</h3>
            <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium tracking-wide text-muted-foreground">
              <span>{project.year}</span>
              <span className="opacity-50">·</span>
              <span>{project.role}</span>
            </div>
          </div>
          {project.techStack?.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {project.techStack.map((tech) => (
                <span key={tech} className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground">
                  {tech}
                </span>
              ))}
            </div>
          )}
          <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            Swipe to explore →
          </span>
        </div>
      )}

      {/* ── PREVIEW (tap to open the website) ── */}
      {layer === "preview" && (
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <span className={eyebrow}>Preview</span>
            <span className={eyebrow}>{project.year}</span>
          </div>
          <div
            role={siteUrl ? "link" : undefined}
            tabIndex={siteUrl ? 0 : undefined}
            aria-label={siteUrl ? `Open ${project.name} website` : undefined}
            data-cursor-hover={siteUrl ? "" : undefined}
            onClick={openSite}
            onKeyDown={(e) => e.key === "Enter" && openSite()}
            className={`group relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary ${
              siteUrl ? "cursor-pointer" : ""
            }`}
          >
            <PreviewImage
              src={project.imagePreview}
              alt={`${project.name} preview`}
              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03] sm:object-cover sm:object-top"
              fallback={<span className="text-xs font-medium text-muted-foreground">No preview image</span>}
            />
            {siteUrl && (
              <span className="absolute bottom-3 right-3 rounded-full bg-foreground px-3.5 py-1.5 text-[11px] font-semibold text-background shadow-lg transition-transform duration-300 group-hover:-translate-y-0.5">
                Visit site ↗
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── DESCRIPTION ── */}
      {layer === "description" && (
        <div className="flex min-h-0 flex-1 flex-col gap-4 px-7 py-6">
          <span className={eyebrow}>About</span>
          <p className="min-h-0 flex-1 touch-pan-y overflow-y-auto text-[15px] leading-relaxed text-foreground/90">{project.description}</p>
        </div>
      )}

      {/* ── LINKS ── */}
      {layer === "links" && (
        <div className="flex flex-1 flex-col gap-5 px-7 py-6">
          <span className={eyebrow}>Links</span>
          {project.links?.length ? (
            <div className="flex flex-wrap gap-2.5">
              {project.links.map((link) => (
                <a
                  key={link.label}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-[18px] py-2.5 text-[13px] font-semibold text-background no-underline transition-opacity hover:opacity-80"
                >
                  {link.label} ↗
                </a>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">No links available.</p>
          )}
          <div className="mt-auto flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span className="inline-block h-4 w-4 rounded-full bg-foreground text-center text-[9px] leading-4 text-background">✓</span>
            All layers explored
          </div>
        </div>
      )}
    </div>
  );
}

// ─── StackCard ────────────────────────────────────────────────────────────────

const CARD_H = 380;
const PEEK = 14; // how much of each card underneath peeks out

function StackCard({
  depth,
  total,
  onSendToBack,
  children,
}: {
  depth: number; // 0 = top of the stack
  total: number;
  onSendToBack: () => void;
  children: React.ReactNode;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-250, 250], [-12, 12]);
  const dragged = useRef(false);
  const isTop = depth === 0;

  return (
    <motion.div
      className="absolute inset-x-0 top-0"
      style={{
        x,
        rotate,
        height: CARD_H,
        zIndex: total - depth,
        pointerEvents: isTop ? "auto" : "none",
        cursor: isTop ? "grab" : "default",
      }}
      drag={isTop ? "x" : false}
      dragSnapToOrigin
      dragMomentum={false}
      dragElastic={0.6}
      whileDrag={{ cursor: "grabbing" }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_e, info: PanInfo) => {
        setTimeout(() => (dragged.current = false), 60);
        if (Math.abs(info.offset.x) > 60 || Math.abs(info.velocity.x) > 300) onSendToBack();
      }}
      // a swipe must never count as a click on a link / the preview inside the card
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <motion.div
        className="h-full"
        initial={false}
        animate={{
          y: depth * PEEK,
          scale: 1 - depth * 0.05,
          rotate: depth === 0 ? 0 : (depth % 2 ? 1 : -1) * (1.2 + depth * 0.4),
        }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        style={{ transformOrigin: "50% 100%" }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

// ─── Stack Detail Viewer ──────────────────────────────────────────────────────

const LAYERS = ["intro", "preview", "description", "links"];

function StackDetail({ project, onClose }: { project: Project; onClose: () => void }) {
  // Layers listed top-first: order[0] is the card on top. Cards are always rendered
  // in the same DOM order (only their depth changes) so React never moves their nodes.
  const [order, setOrder] = useState<string[]>(LAYERS);

  const activeIndex = LAYERS.indexOf(order[0]);

  const sendToBack = (layer: string) =>
    setOrder((prev) => [...prev.filter((l) => l !== layer), layer]);

  return (
    <motion.div
      key="detail"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="mx-auto max-w-md"
    >
      <button
        onClick={onClose}
        className="mb-8 flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Back to projects
      </button>

      <div className="mb-6 flex items-center justify-center gap-2">
        {LAYERS.map((layer, i) => (
          <div
            key={layer}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === activeIndex ? "w-5 bg-foreground" : "w-1.5 bg-border"
            }`}
          />
        ))}
      </div>

      <div className="relative w-full" style={{ height: CARD_H + PEEK * (LAYERS.length - 1) }}>
        {LAYERS.map((layer) => (
          <StackCard
            key={layer}
            depth={order.indexOf(layer)}
            total={LAYERS.length}
            onSendToBack={() => sendToBack(layer)}
          >
            <DetailCardContent layer={layer} project={project} />
          </StackCard>
        ))}
      </div>

      <div className="mt-6 flex flex-col items-center gap-3">
        <button
          onClick={() => sendToBack(order[0])}
          className="rounded-full border border-border px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-secondary"
        >
          Next →
        </button>
        <p className="text-xs text-muted-foreground">Swipe the card, or tap the preview to open the site</p>
      </div>
    </motion.div>
  );
}

// ─── WorkSection ─────────────────────────────────────────────────────────────

const WorkSection = ({ projects = placeholderProjects, isLoading = false }: WorkSectionProps) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedProject = projects.find((p) => p.id === selectedId);

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ["-15%", "15%"]);

  return (
    <section ref={sectionRef} id="work" className="relative px-6 py-32 overflow-hidden">
      {/* Decorative right-side image with parallax */}
      <div
        className="pointer-events-none absolute right-0 top-0 z-0 hidden h-full select-none sm:block"
        style={{ width: "13%" }}
      >
        <motion.img
          src="/art/chart.webp"
          alt=""
          className="h-full w-full object-cover object-center"
          style={{ y: imageY }}
        />
      </div>

      {/* Decorative bottom-left figure with parallax */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 z-0 hidden select-none sm:block"
        style={{ width: "19%", maxWidth: 260 }}
      >
        <motion.img
          src="/art/figure.webp"
          alt=""
          className="w-full object-contain object-bottom"
          style={{ y: imageY }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <ScrollReveal>
          <span className="mb-4 block text-sm font-medium uppercase tracking-[0.3em] text-muted-foreground">
            Selected Work
          </span>
        </ScrollReveal>
        <ScrollReveal delay={0.1}>
          <h2 className="mb-20 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Projects
          </h2>
        </ScrollReveal>

        <AnimatePresence mode="wait">
          {!selectedId && (
            <motion.div
              key="bounce"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18 }}
            >
              {isLoading ? (
                /* Skeleton — prevents layout shift during SSR revalidate */
                <div className="flex items-end justify-center gap-4 pb-10 min-h-[340px]" aria-hidden="true">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton
                      key={i}
                      className="rounded-2xl"
                      style={{
                        width: 160,
                        height: 220 + i * 8,
                        opacity: 1 - Math.abs(i - 2) * 0.15,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <>
                  <div className="sm:hidden">
                    <MobileProjects projects={projects} onSelect={setSelectedId} />
                  </div>
                  <div className="hidden sm:block">
                    <BounceCards projects={projects} onSelect={setSelectedId} />
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {selectedProject && (
            <StackDetail
              key={selectedProject.id}
              project={selectedProject}
              onClose={() => setSelectedId(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

export default WorkSection;