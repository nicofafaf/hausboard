"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTROLLER_MS } from "@/lib/tv/remote";
import { abonniereTvBuehne } from "@/lib/tv/buehneClient";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * „Nico steuert“ auf jeder TV-Seite: Die Bühne zeigt es selbst, alle anderen
 * Seiten (Hausübersicht, Haus, Essen, …) holen den Stand hier leise ab.
 * Läuft ohne Handy-Sitzung, nur mit dem TV-Gerät.
 */
const POLL_MS = 300;

export default function TvControllerNotice() {
  const s = sFuer(useSprache());
  const pathname = usePathname() ?? "/tv";
  const ownNotice = pathname === "/tv/buehne";
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (ownNotice) return;
    return abonniereTvBuehne((data) => {
      const controller = data.remote?.controllerName ?? null;
      const at = data.remote?.controllerAt;
      const now = Date.now();
      const fresh =
        typeof at === "number" && now - at <= CONTROLLER_MS && at - now <= 2000;
      setName(controller && fresh ? controller : null);
    }, POLL_MS);
  }, [ownNotice]);

  if (ownNotice || !name) return null;
  return (
    <p className="tvctrl" role="status" aria-live="polite" data-tv-controller>
      {s("{name} steuert", { name })}
    </p>
  );
}
