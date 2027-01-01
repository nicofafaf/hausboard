"use client";

/**
 * W6 P7: Kurzer, ruhiger Auftritt beim Öffnen am Handy. Ein Linienhaus in
 * Messing, die eigene Figur und ein Satz. Höchstens 1,2 s sichtbar, danach
 * ausblenden und weg. Einmal je Sitzung (sessionStorage). Bei „Bewegung
 * reduzieren" oder breitem Rechner-Fenster: sofort die Startseite, nichts
 * wird gerendert.
 */
import { useEffect, useRef, useState } from "react";
import FigurSvg from "@/components/figur/FigurSvg";
import type { FigurWerte } from "@/lib/figur";
import { spracheImBrowser } from "@/lib/i18n/sprache";
import {
  AUFTRITT_AUSBLEND_MS,
  AUFTRITT_DESKTOP_BREITE,
  AUFTRITT_GRENZE_MS,
  AUFTRITT_SCHLUESSEL,
  AUFTRITT_TAG_SCHLUESSEL,
  auftrittErlaubt,
  auftrittPhase,
  auftrittSatz,
  auftrittTagKey,
  type AuftrittPhase,
} from "@/lib/start/auftritt";
import "./w6-auftritt.css";

export default function W6Auftritt({
  figur,
  name,
}: {
  figur?: FigurWerte | null;
  name?: string | null;
}) {
  const [phase, setPhase] = useState<AuftrittPhase>("aus");
  const gestartet = useRef(false);

  useEffect(() => {
    if (gestartet.current) return;
    gestartet.current = true;

    let reduced = false;
    try {
      reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      reduced = false;
    }
    const desktop = window.innerWidth >= AUFTRITT_DESKTOP_BREITE;
    let gesehen = false;
    try {
      gesehen = window.sessionStorage.getItem(AUFTRITT_SCHLUESSEL) === "1";
    } catch {
      // Ohne Speicher lieber kein Auftritt bei jedem Laden.
      gesehen = true;
    }
    if (!auftrittErlaubt(reduced, gesehen, desktop)) return;
    try {
      window.sessionStorage.setItem(AUFTRITT_SCHLUESSEL, "1");
      // W7 P4: Heute am Handy schon begrüßt – die tägliche Begrüßung fällt aus.
      window.localStorage.setItem(AUFTRITT_TAG_SCHLUESSEL, auftrittTagKey());
    } catch {
      // Nicht schlimm: der Auftritt läuft dann eben beim nächsten Laden.
    }

    const start = Date.now();
    setPhase(auftrittPhase(0));
    const tick = window.setInterval(() => {
      const jetzt = auftrittPhase(Date.now() - start);
      setPhase(jetzt);
      if (jetzt === "aus") window.clearInterval(tick);
    }, 50);
    // Harte Obergrenze: danach ist der Auftritt immer weg.
    const ende = window.setTimeout(() => {
      window.clearInterval(tick);
      setPhase("aus");
    }, AUFTRITT_GRENZE_MS + 50);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(ende);
    };
  }, []);

  if (phase === "aus") return null;
  const sprache = spracheImBrowser();
  const satz = sprache === "en" ? auftrittSatz(name, "en") : auftrittSatz(name);

  return (
    <div
      className={`w6auf${phase === "blendet" ? " is-blendet" : ""}`}
      data-w6-auftritt
      data-w6-auftritt-phase={phase}
      role="status"
      aria-label={satz}
      style={{ transitionDuration: `${AUFTRITT_AUSBLEND_MS}ms` }}
    >
      <span className="w6auf__haus" aria-hidden="true">
        <svg viewBox="0 0 220 180" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 92 110 26l86 66" />
          <path d="M44 82v74h132V82" />
          <rect x="96" y="112" width="28" height="44" stroke="#9aa3ad" />
          <rect x="62" y="100" width="22" height="22" stroke="#9aa3ad" />
          <rect x="136" y="100" width="22" height="22" stroke="#9aa3ad" />
        </svg>
      </span>
      {figur ? (
        <span className="w6auf__figur" aria-hidden="true">
          <FigurSvg figur={figur} pose="stehen" />
        </span>
      ) : null}
      <span className="w6auf__regel" aria-hidden="true" />
      <p className="w6auf__satz" data-w6-auftritt-satz>
        {satz}
      </p>
    </div>
  );
}
