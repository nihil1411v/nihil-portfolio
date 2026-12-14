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

// ─── Fan props for BounceCards ────────────────────────────────────────────────

const getFanProps = (count: number) => {
  if (count === 1)
    return [
      { rotation: 0, x: 0, y: 0 },
    ];
  if (count === 2)
    return [
      { rotation: -12, x: -90, y: 10 },
      { rotation: 12, x: 90, y: 10 },
    ];
  if (count === 3)
    return [
      { rotation: -18, x: -160, y: 20 },
      { rotation: -4, x: -20, y: -10 },
      { rotation: 14, x: 140, y: 15 },
    ];
  if (count === 4)
    return [
      { rotation: -22, x: -200, y: 25 },
      { rotation: -8, x: -70, y: -5 },
      { rotation: 8, x: 70, y: -5 },
      { rotation: 22, x: 200, y: 25 },
    ];
  return [
    { rotation: -24, x: -220, y: 30 },
    { rotation: -12, x: -110, y: 5 },
    { rotation: 0, x: 0, y: -10 },
    { rotation: 12, x: 110, y: 5 },
    { rotation: 24, x: 220, y: 30 },
  ];
};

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

  const totalPages = Math.ceil(projects.length / PAGE_SIZE);
  const pageProjects = projects.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const fanProps = getFanProps(pageProjects.length);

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
  }, [pageProjects.map((p) => p.id).join(",")]);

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
    pageProjects.forEach((_, i) => {
      const el = q(`.bc-card-${i}`);
      gsap.killTweensOf(el);
      const base = fanProps[i];
      if (i === hovIdx) {
        gsap.to(el, { rotation: 0, x: base.x, y: base.y - 18, scale: 1.05, opacity: 1, zIndex: 20, duration: 0.4, ease: "power3.out", overwrite: true });
      } else {
        gsap.to(el, { rotation: base.rotation, x: base.x + (i < hovIdx ? -70 : 70), y: base.y, scale: 0.96, opacity: 1, zIndex: i, duration: 0.4, ease: "power3.out", delay: Math.abs(hovIdx - i) * 0.035, overwrite: true });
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

  return (
    <div className="flex flex-col items-center gap-10">
      <div
        ref={containerRef}
        className="relative mx-auto flex items-center justify-center"
        style={{ width: 700, height: 380 }}
      >
        {pageProjects.map((project, idx) => (
          <div
            key={project.id}
            className={`bc-card bc-card-${idx} absolute cursor-pointer`}
            style={{
              width: 210,
              height: 270,
              borderRadius: 22,
              background: "#ffffff",
              border: "1px solid hsl(240 1% 83%)",
              boxShadow: "0 6px 28px rgba(0,0,0,0.18)",
              zIndex: idx,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
              padding: 28,
              willChange: "transform",
              opacity: 0,
            }}
            onMouseEnter={() => handleMouseEnter(idx)}
            onMouseLeave={handleMouseLeave}
            onClick={() => onSelect(project.id)}
          >
            <div style={{ width: 52, height: 52, borderRadius: 13, background: "#121212", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 700, color: "#ffffff", flexShrink: 0, overflow: "hidden" }}>
              {project.logoUrl ? (
                <img src={project.logoUrl} alt={project.name} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 13 }} />
              ) : (
                project.name.charAt(0)
              )}
            </div>
            <div style={{ textAlign: "center" }}>
              <p style={{ fontSize: 14, fontWeight: 600, color: "#121212", marginBottom: 4, lineHeight: 1.3 }}>{project.name}</p>
              <p style={{ fontSize: 11, color: "#8E8E93", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>{project.year}</p>
              <p style={{ fontSize: 11, color: "#8E8E93" }}>{project.role}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination controls */}
      {totalPages > 1 && (
        <div className="flex items-center gap-6">
          <button
            onClick={() => goTo(page - 1)}
            disabled={page === 0}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              border: "1.5px solid hsl(240 1% 83%)",
              background: page === 0 ? "transparent" : "#121212",
              color: page === 0 ? "#ccc" : "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: page === 0 ? "not-allowed" : "pointer",
              fontSize: 18,
              transition: "all 0.2s",
            }}
            aria-label="Previous projects"
          >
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
                  background: i === page ? "#121212" : "#d4d4d4",
                  border: "none",
                  cursor: i === page ? "default" : "pointer",
                  padding: 0,
                  transition: "all 0.25s",
                }}
                aria-label={`Page ${i + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() => goTo(page + 1)}
            disabled={page === totalPages - 1}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              border: "1.5px solid hsl(240 1% 83%)",
              background: page === totalPages - 1 ? "transparent" : "#121212",
              color: page === totalPages - 1 ? "#ccc" : "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: page === totalPages - 1 ? "not-allowed" : "pointer",
              fontSize: 18,
              transition: "all 0.2s",
            }}
            aria-label="Next projects"
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Detail card content ──────────────────────────────────────────────────────

function DetailCardContent({
  layer,
  project,
}: {
  layer: string;
  project: Project;
}) {
  return (
    <div
      className="w-full h-full rounded-2xl overflow-hidden flex flex-col"
      style={{
        minHeight: 320,
        boxShadow: "0 2px 24px rgba(0,0,0,0.10), 0 1px 4px rgba(0,0,0,0.06)",
        border: "1px solid hsl(240 1% 88%)",
        background: "#fff",
      }}
    >
      {/* ── INTRO ── */}
      {layer === "intro" && (
        <div className="flex flex-col h-full">
          {/* top accent strip */}
          <div
            style={{
              height: 6,
              background: "linear-gradient(90deg, #111 0%, #555 100%)",
              flexShrink: 0,
            }}
          />
          <div className="flex flex-col items-center justify-center gap-4 text-center flex-1 px-8 pb-6 pt-5">
            {/* logo / avatar */}
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 18,
                background: "#111",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 800,
                color: "#fff",
                letterSpacing: "-0.02em",
                boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              {project.logoUrl ? (
                <img
                  src={project.logoUrl}
                  alt={project.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 18 }}
                />
              ) : (
                project.name.charAt(0)
              )}
            </div>
            <div>
              <h3
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#111",
                  letterSpacing: "-0.03em",
                  lineHeight: 1.15,
                  marginBottom: 6,
                }}
              >
                {project.name}
              </h3>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#f3f3f3",
                  borderRadius: 99,
                  padding: "3px 12px",
                  fontSize: 11,
                  color: "#555",
                  fontWeight: 500,
                  letterSpacing: "0.04em",
                  marginBottom: 10,
                }}
              >
                <span>{project.year}</span>
                <span style={{ color: "#bbb" }}>·</span>
                <span>{project.role}</span>
              </div>
            </div>
            {/* Tech stack pills inline on intro card */}
            {project.techStack && project.techStack.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "center" }}>
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: "#111",
                      background: "#fff",
                      border: "1.5px solid #e0e0e0",
                      borderRadius: 7,
                      padding: "3px 8px",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#999",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                fontWeight: 500,
                marginTop: 2,
              }}
            >
              <span>Drag to explore</span>
              <span style={{ fontSize: 14 }}>→</span>
            </div>
          </div>
        </div>
      )}

      {/* ── PREVIEW ── */}
      {layer === "preview" && (
        <div className="flex flex-col h-full">
          <div
            style={{
              height: 6,
              background: "linear-gradient(90deg, #444 0%, #999 100%)",
              flexShrink: 0,
            }}
          />
          <div className="flex flex-col flex-1 px-8 py-6 gap-4">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: "#999",
                }}
              >
                Preview
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: "#bbb",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                {project.year}
              </span>
            </div>
            <div
              style={{
                flex: 1,
                borderRadius: 14,
                background: "linear-gradient(135deg, #f7f7f7 0%, #efefef 100%)",
                border: "1px solid #e8e8e8",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                minHeight: 180,
                overflow: "hidden",
              }}
            >
              {project.imagePreview ? (
                <img
                  src={project.imagePreview}
                  alt={`${project.name} preview`}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: 14,
                  }}
                />
              ) : (
                <>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "#ddd",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 18,
                    }}
                  >
                    🖼
                  </div>
                  <span style={{ fontSize: 12, color: "#bbb", fontWeight: 500 }}>
                    No preview image
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── DESCRIPTION ── */}
      {layer === "description" && (
        <div className="flex flex-col h-full">
          <div
            style={{
              height: 6,
              background: "linear-gradient(90deg, #222 0%, #888 100%)",
              flexShrink: 0,
            }}
          />
          <div className="flex flex-col flex-1 px-8 py-7 gap-5">
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "#999",
              }}
            >
              About
            </span>
            <p
              style={{
                fontSize: 15,
                lineHeight: 1.7,
                color: "#222",
                fontWeight: 400,
                flex: 1,
              }}
            >
              {project.description}
            </p>
          </div>
        </div>
      )}

      {/* ── TECH ── */}
      {layer === "tech" && (
        <div className="flex flex-col h-full">
          <div
            style={{
              height: 6,
              background: "linear-gradient(90deg, #333 0%, #aaa 100%)",
              flexShrink: 0,
            }}
          />
          <div className="flex flex-col flex-1 px-8 py-7 gap-6">
            <div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: "#999",
                  display: "block",
                  marginBottom: 8,
                }}
              >
                Role
              </span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#111",
                  background: "#f3f3f3",
                  padding: "4px 12px",
                  borderRadius: 99,
                  display: "inline-block",
                }}
              >
                {project.role}
              </span>
            </div>
            <div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: "#999",
                  display: "block",
                  marginBottom: 10,
                }}
              >
                Tech Stack
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#111",
                      background: "#fff",
                      border: "1.5px solid #e0e0e0",
                      borderRadius: 8,
                      padding: "4px 10px",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── LINKS ── */}
      {layer === "links" && (
        <div className="flex flex-col h-full">
          <div
            style={{
              height: 6,
              background: "linear-gradient(90deg, #111 0%, #666 100%)",
              flexShrink: 0,
            }}
          />
          <div className="flex flex-col flex-1 px-8 py-7 gap-6">
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "#999",
              }}
            >
              Links
            </span>
            {project.links ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {project.links.map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "#111",
                      color: "#fff",
                      borderRadius: 10,
                      padding: "9px 18px",
                      fontSize: 13,
                      fontWeight: 600,
                      letterSpacing: "0.01em",
                      textDecoration: "none",
                      transition: "opacity 0.15s",
                    }}
                    onMouseEnter={(e) =>
                      ((e.currentTarget as HTMLAnchorElement).style.opacity = "0.8")
                    }
                    onMouseLeave={(e) =>
                      ((e.currentTarget as HTMLAnchorElement).style.opacity = "1")
                    }
                  >
                    {link.label} ↗
                  </a>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "#bbb" }}>No links available.</p>
            )}
            <div
              style={{
                marginTop: "auto",
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#bbb",
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  background: "#111",
                  color: "#fff",
                  fontSize: 9,
                  textAlign: "center",
                  lineHeight: "16px",
                }}
              >
                ✓
              </span>
              All layers explored
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CardRotate ───────────────────────────────────────────────────────────────

function CardRotate({
  children,
  onSendToBack,
  sensitivity,
}: {
  children: React.ReactNode;
  onSendToBack: () => void;
  sensitivity: number;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [60, -60]);
  const rotateY = useTransform(x, [-100, 100], [-60, 60]);

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) {
    if (
      Math.abs(info.offset.x) > sensitivity ||
      Math.abs(info.offset.y) > sensitivity
    ) {
      onSendToBack();
    } else {
      x.set(0);
      y.set(0);
    }
  }

  return (
    <motion.div
      className="absolute inset-0 cursor-grab"
      style={{ x, y, rotateX, rotateY }}
      drag
      dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
      dragElastic={0.6}
      whileTap={{ cursor: "grabbing" }}
      onDragEnd={handleDragEnd}
    >
      {children}
    </motion.div>
  );
}

// ─── Stack Detail Viewer ──────────────────────────────────────────────────────

const LAYERS = ["intro", "preview", "description", "links"];

function StackDetail({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const [stack, setStack] = useState(() =>
    LAYERS.map((layer, i) => ({ id: i, layer }))
  );

  const top = stack.length > 0 ? stack[stack.length - 1] : null;
  const topId = top?.id ?? -1;
  const activeIndex = top ? LAYERS.indexOf(top.layer) : 0;

  const sendToBack = (id: number) => {
    setStack((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const card = prev[idx];
      const next = [...prev.slice(0, idx), ...prev.slice(idx + 1)];
      return [card, ...next];
    });
  };

  return (
    <motion.div
      key="detail"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="mx-auto max-w-lg"
    >
      <motion.button
        onClick={onClose}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-10 flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Back to projects
      </motion.button>

      <div className="mb-8 flex items-center justify-center gap-2">
        {LAYERS.map((_, i) => (
          <motion.div
            key={i}
            animate={{
              width: i === activeIndex ? 20 : 6,
              backgroundColor:
                i === activeIndex ? "hsl(0 0% 7%)" : "hsl(0 0% 80%)",
            }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="h-1.5 rounded-full"
          />
        ))}
      </div>

      <div
        className="relative mx-auto"
        style={{ width: "100%", height: 360, perspective: 600 }}
      >
        {stack.map((card, index) => {
          const isTop = card.id === topId;
          return (
            <CardRotate
              key={card.id}
              onSendToBack={() => sendToBack(card.id)}
              sensitivity={150}
            >
              <motion.div
                className="w-full h-full"
                animate={{
                  rotateZ: (stack.length - index - 1) * 4,
                  scale: 1 + index * 0.06 - stack.length * 0.06,
                  transformOrigin: "90% 90%",
                }}
                initial={false}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                onClick={() => !isTop && sendToBack(card.id)}
              >
                <DetailCardContent layer={card.layer} project={project} />
              </motion.div>
            </CardRotate>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Drag the top card in any direction to see the next layer
      </p>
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
        className="pointer-events-none absolute right-0 top-0 h-full select-none z-0"
        style={{ width: "13%" }}
      >
        <motion.img
          src="/download.png"
          alt=""
          className="h-full w-full object-cover object-center"
          style={{ y: imageY }}
        />
      </div>

      {/* Decorative bottom-left figure with parallax */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 select-none z-0"
        style={{ width: "19%", maxWidth: 260 }}
      >
        <motion.img
          src="/figure.png"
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
              transition={{ duration: 0.35 }}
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
                <BounceCards
                  projects={projects}
                  onSelect={(id) => setSelectedId(id)}
                />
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