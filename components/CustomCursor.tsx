"use client";

import { useEffect, useRef, useState } from "react";

/**
 * CustomCursor
 *
 * - Renders nothing on touch/mobile devices (saves mount cost entirely)
 * - Uses CSS data-state attribute for size transitions (no per-event style writes)
 * - mousemove writes only transform (GPU-composited, zero layout)
 * - mouseover uses closest() with early exit — minimal overhead
 * - willChange: transform set once, never changed
 */
export default function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    setIsVisible(true);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const ring = ringRef.current;
    if (!ring) return;

    const onMouseMove = (e: MouseEvent) => {
      ring.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      ring.style.opacity = "1";
    };

    const onMouseLeave = () => {
      ring.style.opacity = "0";
    };

    const onMouseEnter = () => {
      ring.style.opacity = "1";
    };

    const onMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-cursor-project]")) {
        ring.dataset.state = "project";
      } else if (target.closest("a, button, [role='button'], input, textarea, select, label, [data-cursor-hover]")) {
        ring.dataset.state = "hover";
      } else {
        ring.dataset.state = "";
      }
    };

    document.addEventListener("mousemove",  onMouseMove,  { passive: true });
    document.addEventListener("mouseover",  onMouseOver,  { passive: true });
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    document.documentElement.addEventListener("mouseenter", onMouseEnter);

    return () => {
      document.removeEventListener("mousemove",  onMouseMove);
      document.removeEventListener("mouseover",  onMouseOver);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      document.documentElement.removeEventListener("mouseenter", onMouseEnter);
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className="custom-cursor"
      style={{
        position:        "fixed",
        top:             0,
        left:            0,
        width:           "16px",
        height:          "16px",
        borderRadius:    "50%",
        border:          "1.5px solid rgba(0,0,0,0.75)",
        backgroundColor: "rgba(0,0,0,0.05)",
        boxShadow:       "0 0 15px rgba(0,0,0,0.12)",
        pointerEvents:   "none",
        zIndex:          999999,
        opacity:         1,
        transform:       "translate(-50%,-50%)",
        transition:      "width 0.35s cubic-bezier(0.16,1,0.3,1), height 0.35s cubic-bezier(0.16,1,0.3,1), background-color 0.25s ease, opacity 0.3s ease, border 0.25s ease, box-shadow 0.25s ease",
        willChange:      "transform",
      }}
    />
  );
}
