"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTROLLER_MS } from "@/lib/tv/remote";

/**
 * „Nico steuert“ auf jeder TV-Seite: Die Bühne zeigt es selbst, alle anderen
 * Seiten (Hausübersicht, Haus, Essen, …) holen den Stand hier leise ab.
 * Läuft ohne Handy-Sitzung, nur mit dem TV-Gerät.
 */
const POLL_MS = 300;

export default function TvControllerNotice() {
  const pathname = usePathname() ?? "/tv";
  const ownNotice = pathname === "/tv/buehne";
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (ownNotice) return;
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          remote?: { controllerName?: string | null; controllerAt?: number | null };
        };
        if (!alive) return;
        const controller = data.remote?.controllerName ?? null;
        const at = data.remote?.controllerAt;
        const now = Date.now();
        const fresh =
          typeof at === "number" && now - at <= CONTROLLER_MS && at - now <= 2000;
        setName(controller && fresh ? controller : null);
      } catch {
        // Kein Netz: nächster Versuch.
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [ownNotice]);

  if (ownNotice || !name) return null;
  return (
    <p className="tvctrl" role="status" aria-live="polite" data-tv-controller>
      {name} steuert
    </p>
  );
}
