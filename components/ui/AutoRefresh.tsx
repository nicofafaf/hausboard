"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Hält eine Zuschaueransicht ohne SSE aktuell. */
export default function AutoRefresh({
  enabled = true,
  ms = 3000,
}: {
  enabled?: boolean;
  ms?: number;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => router.refresh(), Math.max(1000, ms));
    return () => clearInterval(timer);
  }, [enabled, ms, router]);

  return null;
}
