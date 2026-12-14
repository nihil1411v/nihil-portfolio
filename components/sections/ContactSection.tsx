"use client";

import { useState, useRef, useEffect, useCallback, useId, type FormEvent, type ChangeEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { motion, useScroll } from "framer-motion";
import ScrollReveal from "@/components/ScrollReveal";
import { useToast } from "@/hooks/use-toast";
import { submitContact } from "@/lib/api";

type FormStatus = "idle" | "loading" | "success" | "error";

interface Country {
  name: string;
  code: string;
  dial: string;
  mask: string; // e.g. "### ### ####" — # = digit
}

function applyMask(digits: string, mask: string): string {
  let i = 0;
  return mask
    .split("")
    .map((ch) => {
      if (ch === "#") return i < digits.length ? digits[i++] : "";
      return i < digits.length ? ch : "";
    })
    .join("")
    .trimEnd();
}

function placeholderFromMask(mask: string): string {
  return mask.replace(/#/g, "0");
}

/** Returns true only when every # slot in the mask is filled. */
function isPhoneComplete(value: string, mask: string): boolean {
  if (!value) return true; // phone is optional — empty is valid
  const required = mask.split("").filter((c) => c === "#").length;
  const digits = value.replace(/\D/g, "").length;
  return digits === required;
}

// Flag rendered via https://flagcdn.com/{code}.svg
const COUNTRIES: Country[] = [
  { name: "Afghanistan",    code: "af", dial: "+93",  mask: "### ### ####"      },
  { name: "Albania",        code: "al", dial: "+355", mask: "### ### ###"        },
  { name: "Algeria",        code: "dz", dial: "+213", mask: "### ### ####"       },
  { name: "Argentina",      code: "ar", dial: "+54",  mask: "## #### ####"       },
  { name: "Australia",      code: "au", dial: "+61",  mask: "### ### ###"        },
  { name: "Austria",        code: "at", dial: "+43",  mask: "### #######"        },
  { name: "Bangladesh",     code: "bd", dial: "+880", mask: "#### ### ###"       },
  { name: "Belgium",        code: "be", dial: "+32",  mask: "### ## ## ##"       },
  { name: "Brazil",         code: "br", dial: "+55",  mask: "## ##### ####"      },
  { name: "Canada",         code: "ca", dial: "+1",   mask: "### ### ####"       },
  { name: "Chile",          code: "cl", dial: "+56",  mask: "# #### ####"        },
  { name: "China",          code: "cn", dial: "+86",  mask: "### #### ####"      },
  { name: "Colombia",       code: "co", dial: "+57",  mask: "### ### ####"       },
  { name: "Denmark",        code: "dk", dial: "+45",  mask: "## ## ## ##"        },
  { name: "Egypt",          code: "eg", dial: "+20",  mask: "### ### ####"       },
  { name: "Ethiopia",       code: "et", dial: "+251", mask: "## ### ####"        },
  { name: "Finland",        code: "fi", dial: "+358", mask: "## ### ####"        },
  { name: "France",         code: "fr", dial: "+33",  mask: "# ## ## ## ##"      },
  { name: "Germany",        code: "de", dial: "+49",  mask: "### #######"        },
  { name: "Ghana",          code: "gh", dial: "+233", mask: "## ### ####"        },
  { name: "Greece",         code: "gr", dial: "+30",  mask: "### ### ####"       },
  { name: "India",          code: "in", dial: "+91",  mask: "##### #####"        },
  { name: "Indonesia",      code: "id", dial: "+62",  mask: "### ### ####"       },
  { name: "Iran",           code: "ir", dial: "+98",  mask: "### ### ####"       },
  { name: "Iraq",           code: "iq", dial: "+964", mask: "### ### ####"       },
  { name: "Ireland",        code: "ie", dial: "+353", mask: "## ### ####"        },
  { name: "Israel",         code: "il", dial: "+972", mask: "## ### ####"        },
  { name: "Italy",          code: "it", dial: "+39",  mask: "### ### ####"       },
  { name: "Japan",          code: "jp", dial: "+81",  mask: "### #### ####"      },
  { name: "Kenya",          code: "ke", dial: "+254", mask: "### ### ###"        },
  { name: "Malaysia",       code: "my", dial: "+60",  mask: "##-### ####"        },
  { name: "Mexico",         code: "mx", dial: "+52",  mask: "### ### ####"       },
  { name: "Morocco",        code: "ma", dial: "+212", mask: "## ### ####"        },
  { name: "Netherlands",    code: "nl", dial: "+31",  mask: "## ### ####"        },
  { name: "New Zealand",    code: "nz", dial: "+64",  mask: "## ### ####"        },
  { name: "Nigeria",        code: "ng", dial: "+234", mask: "### ### ####"       },
  { name: "Norway",         code: "no", dial: "+47",  mask: "### ## ###"         },
  { name: "Pakistan",       code: "pk", dial: "+92",  mask: "### ### ####"       },
  { name: "Philippines",    code: "ph", dial: "+63",  mask: "### ### ####"       },
  { name: "Poland",         code: "pl", dial: "+48",  mask: "### ### ###"        },
  { name: "Portugal",       code: "pt", dial: "+351", mask: "### ### ###"        },
  { name: "Romania",        code: "ro", dial: "+40",  mask: "### ### ###"        },
  { name: "Russia",         code: "ru", dial: "+7",   mask: "### ###-##-##"      },
  { name: "Saudi Arabia",   code: "sa", dial: "+966", mask: "## ### ####"        },
  { name: "Singapore",      code: "sg", dial: "+65",  mask: "#### ####"          },
  { name: "South Africa",   code: "za", dial: "+27",  mask: "## ### ####"        },
  { name: "South Korea",    code: "kr", dial: "+82",  mask: "##-####-####"       },
  { name: "Spain",          code: "es", dial: "+34",  mask: "### ### ###"        },
  { name: "Sri Lanka",      code: "lk", dial: "+94",  mask: "## ### ####"        },
  { name: "Sweden",         code: "se", dial: "+46",  mask: "##-### ## ##"       },
  { name: "Switzerland",    code: "ch", dial: "+41",  mask: "## ### ## ##"       },
  { name: "Taiwan",         code: "tw", dial: "+886", mask: "### ### ###"        },
  { name: "Thailand",       code: "th", dial: "+66",  mask: "##-###-####"        },
  { name: "Turkey",         code: "tr", dial: "+90",  mask: "### ### ## ##"      },
  { name: "UAE",            code: "ae", dial: "+971", mask: "## ### ####"        },
  { name: "Ukraine",        code: "ua", dial: "+380", mask: "## ### ## ##"       },
  { name: "United Kingdom", code: "gb", dial: "+44",  mask: "#### ### ###"       },
  { name: "United States",  code: "us", dial: "+1",   mask: "### ### ####"       },
  { name: "Vietnam",        code: "vn", dial: "+84",  mask: "### ### ####"       },
];

// Use SVG flags — one request, resolution-independent, no srcSet needed.
// `eager` only for the selected flag shown in the trigger; dropdown items use `lazy`.
function FlagImg({ code, eager = false }: { code: string; eager?: boolean }) {
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
      width={24}
      height={18}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      alt={code.toUpperCase()}
      style={{ display: "inline-block", borderRadius: 2, objectFit: "cover", flexShrink: 0 }}
    />
  );
}

// ─── Hover lift wrapper ───────────────────────────────────────────────────────
function TiltField({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    if (ref.current)
      ref.current.style.transform = "translateY(-3px)";
  };

  const handleMouseLeave = () => {
    if (ref.current)
      ref.current.style.transform = "translateY(0px)";
  };

  return (
    <div
      ref={ref}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{ transition: "transform 0.2s ease" }}
    >
      {children}
    </div>
  );
}

// ─── Preload only visible/recently-used flags ────────────────────────────────
// We no longer preload all 60 flags upfront — that fires 60 simultaneous
// network requests and delays everything else. Flags are loaded on-demand
// by the browser as they appear in the dropdown (loading="lazy") or trigger.

// ─── Country phone picker ────────────────────────────────────────────────────
function PhoneInput({
  value,
  onChange,
  onFocus,
  onBlur,
  lifted = false,
  onValidityChange,
  inputId,
}: {
  value: string;
  onChange: (val: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  lifted?: boolean;
  onValidityChange?: (valid: boolean) => void;
  inputId?: string;
}) {
  const [selected, setSelected] = useState<Country>(
    COUNTRIES.find((c) => c.code === "us") ?? COUNTRIES[0]
  );
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const [touched, setTouched] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownPortalRef = useRef<HTMLDivElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const isValid = isPhoneComplete(value, selected.mask);
  const showError = touched && !isValid;

  const filtered = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.dial.includes(search)
  );

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setDropdownStyle({
      position: "fixed",
      top: rect.bottom + 4,
      left: rect.left,
      width: 264,
      zIndex: 9999,
    });
  };

  const handleOpen = () => {
    updatePosition();
    setOpen(true);
  };

  // Close only on outside click — no scroll listener
  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchRef.current?.focus(), 50);

    const handleMouseDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownPortalRef.current?.contains(target)
      )
        return;
      setOpen(false);
    };

    const handleScroll = (e: Event) => {
      if (dropdownPortalRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  // Reposition if window resizes while open
  useEffect(() => {
    if (!open) return;
    const onResize = () => updatePosition();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  const handleSelect = (country: Country) => {
    setSelected(country);
    setSearch("");
    setOpen(false);
    setTouched(false); // reset error state when country changes
    onChange(""); // clear number so new mask applies fresh
    onValidityChange?.(true); // freshly cleared = valid until they type
    setTimeout(() => phoneInputRef.current?.focus(), 50);
  };

  // Format typed input against the selected country mask
  const handlePhoneChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, ""); // digits only
    const maxDigits = selected.mask.split("").filter((c) => c === "#").length;
    const capped = raw.slice(0, maxDigits);
    const formatted = applyMask(capped, selected.mask);
    onChange(formatted);
    onValidityChange?.(isPhoneComplete(formatted, selected.mask));
  };

  const dropdown = open
    ? createPortal(
        <div
          ref={dropdownPortalRef}
          style={dropdownStyle}
          className="max-h-60 bg-background border border-border rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search country..."
            className="px-3 py-2 text-sm bg-secondary border-b border-border outline-none text-foreground placeholder:text-muted-foreground"
          />
          <div className="overflow-y-auto flex-1 relative">
            {filtered.map((c) => (
              <button
                key={c.name}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(c)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-secondary transition-colors ${
                  c.name === selected.name ? "bg-secondary" : ""
                }`}
              >
                <FlagImg code={c.code} />
                <span className="flex-1 text-foreground">{c.name}</span>
                <span className="text-muted-foreground text-xs">{c.dial}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">
                No results
              </p>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="flex w-full h-full">
      {/* Country selector trigger */}
      <span
        ref={triggerRef}
        onClick={open ? () => setOpen(false) : handleOpen}
        className="flex items-center shrink-0 w-[80px] px-3 gap-1.5 text-sm font-medium text-foreground hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer select-none rounded-l-xl"
      >
        <FlagImg code={selected.code} eager />
        <span className="text-xs leading-none">{selected.dial}</span>
        <svg className="w-3 h-3 text-muted-foreground mb-px" viewBox="0 0 12 12" fill="none">
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>

      {dropdown}

      {/* Number input */}
      <div className="relative flex-1 min-w-0 flex items-center">
        <input
          ref={phoneInputRef}
          id={inputId}
          name="phone"
          type="tel"
          inputMode="numeric"
          value={value}
          onChange={handlePhoneChange}
          onFocus={onFocus}
          onBlur={() => {
            if (value) setTouched(true);
            onBlur?.();
          }}
          placeholder={lifted ? placeholderFromMask(selected.mask) : ""}
          className="w-full h-full px-3 pt-6 pb-2 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground/60 rounded-r-xl"
        />
        {/* Inline validity icon — only shown after blur */}
        {touched && value && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {isValid ? (
              <svg className="w-4 h-4 text-green-500" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M5 8l2.5 2.5L11 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            ) : (
              <svg className="w-4 h-4 text-red-400" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 5v4M8 11v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            )}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Floating label field ────────────────────────────────────────────────────
function FloatingLabelField({
  label,
  name,
  value,
  onChange,
  placeholder,
  required,
  type = "text",
}: {
  label: string;
  name: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;

  return (
    <TiltField>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={lifted ? (placeholder ?? "") : ""}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="w-full h-14 rounded-xl border border-border bg-secondary px-4 pt-5 pb-1 text-sm text-foreground outline-none transition-colors focus:border-foreground/40 placeholder:text-muted-foreground/60"
        />
        <label
          htmlFor={id}
          className={`pointer-events-none absolute left-4 transition-all duration-150 font-medium ${
            lifted
              ? "top-2 text-[10px] uppercase tracking-widest text-muted-foreground"
              : "top-4 text-sm text-muted-foreground"
          } ${focused ? "!text-foreground/60" : ""}`}
        >
          {label}
          {required && <span className="ml-0.5">*</span>}
        </label>
      </div>
    </TiltField>
  );
}

// ─── Floating label textarea ─────────────────────────────────────────────────
function FloatingLabelTextarea({
  label,
  name,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;

  return (
    <TiltField>
      <div className="relative">
        <textarea
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={lifted ? (placeholder ?? "") : ""}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="w-full min-h-[150px] rounded-xl border border-border bg-secondary px-4 pt-7 pb-3 text-sm text-foreground outline-none transition-colors focus:border-foreground/40 placeholder:text-muted-foreground/60 resize-y"
        />
        <label
          htmlFor={id}
          className={`pointer-events-none absolute left-4 transition-all duration-150 font-medium ${
            lifted
              ? "top-2 text-[10px] uppercase tracking-widest text-muted-foreground"
              : "top-4 text-sm text-muted-foreground"
          } ${focused ? "!text-foreground/60" : ""}`}
        >
          {label}
          {required && <span className="ml-0.5">*</span>}
        </label>
      </div>
    </TiltField>
  );
}

// ─── Floating label phone wrapper ────────────────────────────────────────────
function FloatingPhoneField({
  value,
  onChange,
  onValidityChange,
}: {
  value: string;
  onChange: (val: string) => void;
  onValidityChange?: (valid: boolean) => void;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [phoneValid, setPhoneValid] = useState(true);
  const lifted = focused || value.length > 0;

  // ~80px = width of flag + dial + chevron + divider
  const FLAG_WIDTH = 80;

  const handleValidity = (valid: boolean) => {
    setPhoneValid(valid);
    onValidityChange?.(valid);
  };

  const borderColor = !phoneValid && !focused
    ? "border-red-400"
    : focused
    ? "border-foreground/40"
    : "border-border";

  return (
    <TiltField>
      <div>
        <div
          className={`relative flex h-14 w-full rounded-xl border bg-secondary transition-colors ${borderColor}`}
        >
          {/* Floating label — starts AFTER the flag selector area */}
          <label
            htmlFor={id}
            style={{ left: lifted ? FLAG_WIDTH + 8 : FLAG_WIDTH + 8 }}
            className={`pointer-events-none absolute transition-all duration-150 font-medium z-10 ${
              lifted
                ? "top-2 text-[10px] uppercase tracking-widest text-muted-foreground"
                : "top-[17px] text-sm text-muted-foreground"
            } ${focused ? "!text-foreground/60" : ""}`}
          >
            Contact Number
          </label>

          <PhoneInput
            inputId={id}
            value={value}
            onChange={onChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            lifted={lifted}
            onValidityChange={handleValidity}
          />
        </div>
        {/* Helper text — only shown when invalid and not focused */}
        {!phoneValid && !focused && value && (
          <p className="mt-1 ml-1 text-[11px] text-red-400">
            Please enter a complete number for the selected country.
          </p>
        )}
      </div>
    </TiltField>
  );
}

// ─── Floating submit button ──────────────────────────────────────────────────
function SubmitButton({ status }: { status: FormStatus }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x, y });
  };

  const label =
    status === "loading"
      ? "Sending..."
      : status === "success"
      ? "Sent ✓"
      : status === "error"
      ? "Try Again"
      : "Send Message";

  return (
    <motion.button
      ref={ref}
      type="submit"
      disabled={status === "loading" || status === "success"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setTilt({ x: 0, y: 0 }); }}
      onMouseMove={handleMouseMove}
      animate={{
        rotateX: hovered ? -tilt.y * 10 : 0,
        rotateY: hovered ? tilt.x * 10 : 0,
        scale: hovered ? 1.03 : 1,
      }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      style={{ transformStyle: "preserve-3d" }}
      className="relative mt-4 overflow-hidden rounded-xl bg-foreground px-10 py-4 text-sm font-semibold text-background disabled:opacity-60 sm:w-auto"
    >
      {/* Shine sweep on hover */}
      <motion.span
        className="pointer-events-none absolute inset-0 bg-white/10"
        initial={{ x: "-100%" }}
        animate={{ x: hovered ? "100%" : "-100%" }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        style={{ skewX: -20 }}
      />
      <span className="relative z-10">{label}</span>
    </motion.button>
  );
}
const ContactSection = () => {
  const { toast } = useToast();
  const [status, setStatus] = useState<FormStatus>("idle");

  // ── Scroll-scrubbed frame sequence ─────────────────────────────────────────
  const TOTAL_FRAMES = 76;
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<HTMLImageElement[]>([]);
  const wantedRef = useRef(0); // frame the current scroll position asks for

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"], // full journey through viewport
  });

  // Draw the wanted frame, or the closest one that has already downloaded
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const want = wantedRef.current;
    for (let d = 0; d < TOTAL_FRAMES; d++) {
      const img = [framesRef.current[want - d], framesRef.current[want + d]].find(
        (f) => f?.complete && f.naturalWidth
      );
      if (!img) continue;
      // resizing a canvas reallocates it, so only do it once
      if (canvas.width !== img.naturalWidth) canvas.width = img.naturalWidth;
      if (canvas.height !== img.naturalHeight) canvas.height = img.naturalHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      return;
    }
  }, []);

  // Turn the gears over the middle part of the scroll, so they move about twice as fast
  const showProgress = useCallback(
    (v: number) => {
      const p = Math.min(1, Math.max(0, (v - 0.1) / 0.5));
      wantedRef.current = Math.round(p * (TOTAL_FRAMES - 1));
      draw();
    },
    [draw]
  );

  // Download frames only on wide screens (the canvas is hidden below that)
  // and only when the section is getting close.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !window.matchMedia("(min-width: 1024px)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        for (let i = 0; i < TOTAL_FRAMES; i++) {
          const img = new window.Image();
          img.onload = draw;
          img.src = `/clock/${String(i).padStart(3, "0")}.webp`;
          framesRef.current[i] = img;
        }
      },
      { rootMargin: "800px" }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    showProgress(scrollYProgress.get());
    return scrollYProgress.on("change", showProgress);
  }, [scrollYProgress, showProgress]);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    description: "",
    duration: "",
    budget: "",
  });
  const [phoneValid, setPhoneValid] = useState(true);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!form.name || !form.email || !form.description) {
      toast({
        title: "Missing fields",
        description:
          "Please fill in at least your name, email, and project description.",
        variant: "destructive",
      });
      return;
    }

    if (!phoneValid) {
      toast({
        title: "Invalid phone number",
        description: "Please enter a complete number for the selected country, or leave it blank.",
        variant: "destructive",
      });
      return;
    }

    setStatus("loading");

    try {
      const result = await submitContact({
        name:        form.name,
        email:       form.email,
        phone:       form.phone       || undefined,
        description: form.description,
        duration:    form.duration    || undefined,
        budget:      form.budget      || undefined,
      });

      if (!result.success) {
        throw new Error(result.error);
      }

      setStatus("success");
      toast({
        title: "Message sent",
        description: "Thank you. I'll get back to you within 24 hours.",
      });
      setPhoneValid(true);
      setForm({
        name: "",
        phone: "",
        email: "",
        description: "",
        duration: "",
        budget: "",
      });
      setTimeout(() => setStatus("idle"), 3000);
    } catch (err) {
      setStatus("error");
      toast({
        title: "Something went wrong",
        description:
          err instanceof Error
            ? err.message
            : "Please try again or reach out directly via email.",
        variant: "destructive",
      });
      setTimeout(() => setStatus("idle"), 3000);
    }
  };

  return (
    <section ref={sectionRef} id="contact" className="px-6 py-32" suppressHydrationWarning>
      <div className="mx-auto max-w-7xl px-8 lg:px-16">
        <div className="flex flex-col lg:flex-row lg:items-start lg:gap-16 xl:gap-24">
          {/* Left: form */}
          <div className="flex-1 min-w-0 lg:ml-12 xl:ml-16">
            <ScrollReveal>
              <span className="mb-4 block text-sm font-medium uppercase tracking-[0.3em] text-muted-foreground">
                Start a Project
              </span>
            </ScrollReveal>
            <ScrollReveal delay={0.1}>
              <h2 className="mb-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                Let&apos;s build something great.
              </h2>
            </ScrollReveal>
            <ScrollReveal delay={0.2}>
              <p className="mb-16 max-w-xl text-base leading-relaxed text-muted-foreground">
                I work with businesses and founders who value quality. If you
                have a project in mind, share the details below and I&apos;ll
                respond within 24 hours.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Name */}
                  <FloatingLabelField
                    label="Name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your name"
                    required
                  />

                  {/* Contact Number */}
                  <FloatingPhoneField
                    value={form.phone}
                    onChange={(val) =>
                      setForm((prev) => ({ ...prev, phone: val }))
                    }
                    onValidityChange={setPhoneValid}
                  />
                </div>

                {/* Email */}
                <FloatingLabelField
                  label="Email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@company.com"
                  required
                />

                {/* Project description */}
                <FloatingLabelTextarea
                  label="Project Description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Tell me about your project, goals, and timeline..."
                  required
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Duration */}
                  <FloatingLabelField
                    label="Project Duration"
                    name="duration"
                    value={form.duration}
                    onChange={handleChange}
                    placeholder="e.g. 2-3 months"
                  />

                  {/* Budget */}
                  <FloatingLabelField
                    label="Budget"
                    name="budget"
                    value={form.budget}
                    onChange={handleChange}
                    placeholder="e.g. 5,000 - 10,000"
                  />
                </div>

                <SubmitButton status={status} />
              </form>
            </ScrollReveal>
          </div>

          {/* Right: scroll-scrubbed frame sequence */}
          <div className="hidden lg:flex lg:w-[380px] xl:w-[440px] shrink-0 items-center justify-center self-stretch ml-4">
            <motion.div
              className="w-full"
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              viewport={{ once: true }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-auto object-contain"
                style={{
                  opacity: 0.88,
                  WebkitMaskImage: "radial-gradient(ellipse 80% 85% at 50% 50%, black 40%, transparent 100%)",
                  maskImage: "radial-gradient(ellipse 80% 85% at 50% 50%, black 40%, transparent 100%)",
                }}
              />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;