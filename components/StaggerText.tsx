"use client";

import { motion } from "framer-motion";
import type { ElementType } from "react";

interface StaggerTextProps {
  text: string;
  className?: string;
  delay?: number;
  as?: "h1" | "h2" | "h3" | "p" | "span";
}

const containerVariants = {
  hidden: {},
  visible: (delay: number) => ({
    transition: {
      staggerChildren: 0.07,
      delayChildren: delay,
    },
  }),
};

const wordVariants = {
  hidden:  { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number],
    },
  },
};

/**
 * StaggerText — one IntersectionObserver total, staggerChildren drives word animation.
 * Previously each word had its own observer — this version batches all into one container.
 */
export default function StaggerText({
  text,
  className = "",
  delay = 0,
  as: Tag = "span",
}: StaggerTextProps) {
  const Tag_ = Tag as ElementType;
  const words = text.split(" ");

  return (
    <Tag_ className={className}>
      <motion.span
        style={{ display: "inline" }}
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        custom={delay}
      >
        {words.map((word, i) => (
          <motion.span
            key={i}
            variants={wordVariants}
            className="inline-block mr-[0.3em]"
          >
            {word}
          </motion.span>
        ))}
      </motion.span>
    </Tag_>
  );
}
