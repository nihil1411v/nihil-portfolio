"use client";

import { useEffect, useRef } from "react";
import ScrollReveal from "@/components/ScrollReveal";
import StaggerText from "@/components/StaggerText";

const AboutSection = () => {
  const plantRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (!plantRef.current || !sectionRef.current) return;

      const section = sectionRef.current;
      const rect = section.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // Only animate while the section is in view
      if (rect.bottom < 0 || rect.top > windowHeight) return;

      // Progress from 0 (section top at viewport bottom) to 1 (section bottom at viewport top)
      const progress = 1 - rect.bottom / (windowHeight + rect.height);

      // Parallax: plant moves up slower than scroll (subtler = more natural)
      const translateY = progress * -60; // max 60px upward shift
      plantRef.current.style.transform = `translateY(${translateY}px)`;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // run once on mount

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      ref={sectionRef}
      id="about"
      className="relative px-6 py-32 overflow-hidden"
    >
      {/* Plant image — bottom left, z-0 so it never covers text */}
      <div
        ref={plantRef}
        className="pointer-events-none absolute left-0 bottom-0 w-[28%] select-none z-0 will-change-transform"
        style={{ transition: "transform 0.1s linear" }}
      >
        <img
          src="/art/plant.webp"
          alt=""
          className="w-full object-contain object-bottom"
          style={{
            maskImage:
              "linear-gradient(to top, transparent 0%, black 25%, black 75%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to top, transparent 0%, black 25%, black 75%, transparent 100%)",
          }}
        />
      </div>

      {/* All text content sits above the plant via z-10 */}
      <div className="relative z-10 mx-auto max-w-4xl">
        <ScrollReveal>
          <span className="mb-4 block text-sm font-medium uppercase tracking-[0.3em] text-muted-foreground">
            About
          </span>
        </ScrollReveal>

        <div className="mb-12">
          <StaggerText
            text="Building digital products that scale — with precision, speed, and purpose."
            as="h2"
            className="text-3xl font-bold leading-snug tracking-tight text-foreground sm:text-4xl md:text-5xl"
          />
        </div>

        <div className="grid gap-8 md:grid-cols-2">
          <ScrollReveal delay={0.2}>
            <p className="text-base leading-relaxed text-muted-foreground">
              I&apos;m a full stack developer who thrives under deadlines. My
              focus is on creating digital products that are not only visually
              refined but built on solid, scalable architecture. Every project I
              take on is treated as a product — not just a website.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.3}>
            <p className="text-base leading-relaxed text-muted-foreground">
              My long-term vision is to build a company rooted in exceptional
              digital craftsmanship. Until then, I partner with ambitious
              businesses and founders who understand the value of quality
              engineering paired with thoughtful design.
            </p>
          </ScrollReveal>
        </div>

        <ScrollReveal delay={0.4}>
          <div className="mt-16 grid grid-cols-2 gap-8 sm:grid-cols-4">
            {[
              { label: "Years Experience", value: "2+" },
              { label: "Projects Delivered", value: "5+" },
              { label: "Client Retention", value: "95%" },
              { label: "Response Time", value: "<2h" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <span className="block text-3xl font-bold text-foreground">
                  {stat.value}
                </span>
                <span className="mt-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default AboutSection;