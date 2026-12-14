"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

const NAV_LINKS = [
  { label: "Work",    href: "#work"    },
  { label: "About",   href: "#about"   },
  { label: "Contact", href: "#contact" },
] as const;

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = mounted && resolvedTheme === "dark";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.nav
      role="navigation"
      aria-label="Main navigation"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className={`fixed left-0 right-0 top-0 z-50 transition-shadow duration-300 ${
        scrolled ? "shadow-sm" : ""
      } bg-background/80 backdrop-blur-md`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <a
          href="#"
          aria-label="Back to top"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-3 text-sm font-semibold tracking-tight text-foreground transition-opacity hover:opacity-70"
        >
          <img
            src="/icon-192.png"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 rounded-full border border-border object-cover"
          />
          Nihil P
        </a>
        <div className="flex items-center gap-4 sm:gap-8">
        <ul className="flex items-center gap-4 sm:gap-8 list-none m-0 p-0" role="list">
          {NAV_LINKS.map(({ label, href }) => (
            <li key={label}>
              <a
                href={href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-secondary"
        >
          {mounted && (isDark ? <Sun size={16} /> : <Moon size={16} />)}
        </button>
        </div>
      </div>
    </motion.nav>
  );
}
