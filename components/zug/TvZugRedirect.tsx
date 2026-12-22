"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isTvBrowser } from "@/lib/shell/tvScroll";

/**
 * Der Wochenzug am TV: Wer am Fernseher angemeldet ist, landet auf der
 * TV-Ansicht `/tv/zug` mit großer „Jetzt ziehen“-Taste. Am Handy bleibt die
 * Bühnenansicht unverändert.
 */
export default function TvZugRedirect({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const finePointer =
      typeof window.matchMedia === "function" && window.matchMedia("(any-pointer: fine)").matches;
    if (!isTvBrowser({ userAgent: navigator.userAgent, width: window.innerWidth, finePointer })) {
      return;
    }
    setRedirecting(true);
    router.replace("/tv/zug");
  }, [router]);

  if (redirecting) {
    return <div aria-hidden style={{ position: "fixed", inset: 0, background: "#0b0d10" }} />;
  }
  return <>{children}</>;
}
