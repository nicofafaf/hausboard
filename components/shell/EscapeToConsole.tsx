"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Auf TV-Seiten führt Zurück zur Bühne, nicht zur Konsolen-Startseite. */
function isTvPath(pathname: string): boolean {
  return pathname.startsWith("/tv") || pathname.endsWith("/tv");
}

/** Escape führt aus jedem Bereich zurück auf die Konsole. */
export default function EscapeToConsole() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    if (isTvPath(pathname)) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (event.key !== "Escape") return;
      event.preventDefault();
      router.push("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, pathname]);

  return null;
}
