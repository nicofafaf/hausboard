"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { isTvStage, tvStagePath } from "@/lib/tv/buehne";
import { abonniereTvBuehne } from "@/lib/tv/buehneClient";

const REPORT_MS = 1000;
const SYNC_MS = 400;

/**
 * Meldet eine TV-Seite (Kisten, Chronik, Budget, Übersicht, Zug) an das Handy
 * und folgt einem Bereichswechsel der Fernbedienung zur passenden TV-Seite.
 */
export default function TvPagePresence({
  stage,
  title,
  hint,
  sync = true,
}: {
  stage: string;
  title: string;
  hint: string;
  sync?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const baseline = useRef<string | null>(null);

  useEffect(() => {
    const send = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            report: { stage, title, hint, volume: 6, paused: false, screenOn: true },
          }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: nächster Herzschlag.
      }
    };
    void send();
    const id = window.setInterval(() => void send(), REPORT_MS);
    return () => window.clearInterval(id);
  }, [stage, title, hint]);

  useEffect(() => {
    if (!sync) return;
    return abonniereTvBuehne((data) => {
      // Bei der Kartenfernbedienung führt die Brücke die Navigation aus;
      // diese Seite soll dann nicht dazwischenfunken.
      if (data.remote?.mode === "start") return;
      if (!isTvStage(data.stage)) return;
      if (baseline.current === null) {
        baseline.current = data.stage;
        return;
      }
      if (data.stage === baseline.current) return;
      const target = tvStagePath(data.stage);
      if (target !== pathname) router.push(target);
    }, SYNC_MS);
  }, [sync, pathname, router]);

  return null;
}
