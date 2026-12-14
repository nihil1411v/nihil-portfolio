import type { Metadata } from "next";

/**
 * Admin route — explicitly excluded from search engine indexing.
 * robots.ts also disallows this path for belt-and-suspenders coverage.
 */
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
