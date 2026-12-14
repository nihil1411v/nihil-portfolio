"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import ScrollReveal from "@/components/ScrollReveal";

const values = [
  {
    number: "01",
    title: "Modern UI/UX",
    description:
      "Interfaces that look exceptional and feel intuitive. Every interaction is purposeful.",
  },
  {
    number: "02",
    title: "Responsive Design",
    description:
      "Pixel-perfect across every device. Desktop, tablet, and mobile — no compromises.",
  },
  {
    number: "03",
    title: "Full Stack Development",
    description:
      "Complete solutions from frontend polish to backend architecture, all under one roof.",
  },
  {
    number: "04",
    title: "SEO-Focused Structure",
    description:
      "Built for visibility. Clean markup, fast loading, and structured data from day one.",
  },
  {
    number: "05",
    title: "Scalable Architecture",
    description:
      "Code that grows with your business. No rewrites, no technical debt.",
  },
  {
    number: "06",
    title: "Fast Deployment",
    description:
      "From concept to production efficiently. Agile workflow, clear milestones, reliable delivery.",
  },
];

const ValueSection = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ["10%", "-10%"]);

  return (
    <section ref={sectionRef} id="value" className="relative px-6 py-32 overflow-hidden">
      {/* Decorative left-side lightning image */}
      <div
        className="pointer-events-none absolute left-0 select-none z-0"
        style={{ width: "28%", top: "-50px", height: "100%" }}
      >
        <motion.img
          src="/f299e850a18f1836d885a16f7ece261f.jpg"
          alt=""
          className="h-full w-full object-contain object-center"
          style={{ y: imageY, opacity: 0.25 }}
        />
      </div>

      {/* Decorative right-side cross image */}
      <div
        className="pointer-events-none absolute right-0 select-none z-0"
        style={{ width: "28%", top: "30%", height: "110%" }}
      >
        <motion.img
          src="/27bc219200c847c70504ec1273183674.jpg"
          alt=""
          className="h-full w-full object-contain object-center"
          style={{ y: imageY }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl">
        <ScrollReveal>
          <span className="mb-4 block text-sm font-medium uppercase tracking-[0.3em] text-muted-foreground">
            What I Deliver
          </span>
        </ScrollReveal>
        <ScrollReveal delay={0.1}>
          <h2 className="mb-20 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Built for results.
          </h2>
        </ScrollReveal>

        <div className="grid gap-0 divide-y divide-border">
          {values.map((value, index) => (
            <ScrollReveal key={value.number} delay={index * 0.08}>
              <motion.div
                className="group flex items-start gap-8 py-8 md:items-center"
                whileHover={{ x: 8 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                <span className="shrink-0 text-sm font-medium text-accent">
                  {value.number}
                </span>
                <div className="flex flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-12">
                  <h3 className="min-w-[200px] text-lg font-semibold text-foreground transition-colors group-hover:text-foreground/80">
                    {value.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {value.description}
                  </p>
                </div>
              </motion.div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ValueSection;