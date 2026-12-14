import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Providers from "@/app/providers";
import CustomCursorLoader from "@/components/CustomCursorLoader";
import Galaxy from "@/components/Galaxy";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  preload: true,
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://your-domain.vercel.app";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "NIHIL",
  url: SITE_URL,
  jobTitle: "Full-Stack Developer & Website Builder",
  description:
    "NIHIL is a full-stack developer and website builder specialising in React, Next.js, and Supabase — crafting fast, scalable web applications from concept to deployment.",
  sameAs: [],
  knowsAbout: [
    "React", "Next.js", "Supabase", "TypeScript",
    "Full-Stack Development", "Website Development", "Web Applications",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)",  color: "#0f0f0f" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NIHIL – Full-Stack Developer & Website Builder",
    template: "%s | NIHIL",
  },
  description:
    "NIHIL is a full-stack developer and website builder specialising in React, Next.js, and Supabase. Explore projects, case studies, and get in touch.",
  keywords: [
    "NIHIL", "full-stack developer", "website developer", "website builder",
    "React developer", "Next.js developer", "Supabase", "TypeScript",
    "web developer portfolio", "frontend developer", "backend developer",
  ],
  authors: [{ name: "NIHIL", url: SITE_URL }],
  creator: "NIHIL",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "NIHIL – Portfolio",
    title: "NIHIL – Full-Stack Developer & Website Builder",
    description:
      "Full-stack developer and website builder specialising in React, Next.js, and Supabase. Fast, scalable web apps from concept to deployment.",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "NIHIL – Full-Stack Developer & Website Builder", type: "image/jpeg" }],
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "NIHIL – Full-Stack Developer & Website Builder",
    description: "Full-stack developer and website builder specialising in React, Next.js, and Supabase.",
    images: ["/og-image.jpg"],
  },
  alternates: { canonical: SITE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  icons: {
    // ?v=2 busts the browser's aggressive favicon cache
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: [{ url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={inter.className}>
        {/* Dark-mode ink filter: alpha = 1 - luminance, colour = near-white */}
        <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }} focusable="false">
          <defs>
            <filter id="ink-art" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
              <feColorMatrix
                type="matrix"
                result="ink"
                values="0 0 0 0 0.93
                        0 0 0 0 0.93
                        0 0 0 0 0.93
                        -0.3333 -0.3333 -0.3333 0 1"
              />
              {/* keep only where the source image actually has pixels (avoids edge fringes) */}
              <feComposite in="ink" in2="SourceAlpha" operator="in" />
            </filter>
          </defs>
        </svg>
        <Providers>
          <CustomCursorLoader />

          <div style={{ position: "relative" }}>
            <Galaxy />
            <div style={{ position: "relative", zIndex: 1 }}>
              {children}
            </div>
          </div>
        </Providers>
      </body>
    </html>
  );
}