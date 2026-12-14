"use client";

import dynamic from "next/dynamic";

// ssr: false ensures the cursor never renders during SSR
// (avoids hydration mismatch since it checks window.matchMedia at runtime)
const CustomCursor = dynamic(() => import("@/components/CustomCursor"), {
  ssr: false,
});

export default function CustomCursorLoader() {
  return <CustomCursor />;
}
