"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Erfolg, Fehler, Laden, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import "./ZustandProbe.css";

type Zustand = "laden" | "leer" | "fehler" | "erfolg";

const ZUSTAENDE: Zustand[] = ["laden", "leer", "fehler", "erfolg"];

/**
 * Runde 24: Zustandswechsler für die Prüfung der Feinzustände.
 * Nur mit ?zustand=laden|leer|fehler|erfolg und nur für angemeldete Personen.
 * Zeigt denselben hb-Zustand auf jeder Handy-Seite und jeder TV-Bühne.
 */
export default function ZustandProbe({ enabled }: { enabled: boolean }) {
  const pathname = usePathname() ?? "/";
  const [kind, setKind] = useState<Zustand | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const read = () => {
      const raw = new URLSearchParams(window.location.search).get("zustand");
      const next = ZUSTAENDE.includes(raw as Zustand) ? (raw as Zustand) : null;
      setKind(next);
      if (next) document.documentElement.dataset.zustand = next;
      else delete document.documentElement.dataset.zustand;
    };
    read();
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("popstate", read);
      delete document.documentElement.dataset.zustand;
    };
  }, [enabled, pathname]);

  if (!enabled || !kind) return null;

  const tv = pathname.startsWith("/tv");
  const ziel = tv ? "/tv" : "/";
  const weiter = <SekundaerKnopf href={pathname}>Weiter</SekundaerKnopf>;

  let inhalt;
  if (kind === "laden") {
    inhalt = <Laden label="Wird geladen" />;
  } else if (kind === "leer") {
    inhalt = (
      <Leer
        title="Noch nichts da."
        text="Hier ist gerade nichts. Öffne den nächsten Schritt."
        symbol="list"
        action={
          <PrimaerKnopf href={ziel}>{tv ? "Zum Dock" : "Zur Übersicht"}</PrimaerKnopf>
        }
      />
    );
  } else if (kind === "fehler") {
    inhalt = (
      <Fehler
        title="Das hat nicht geklappt."
        text="Die Verbindung ist weg. Prüfe dein Netz und versuche es erneut."
        action={
          <PrimaerKnopf type="button" onClick={() => window.location.reload()}>
            Erneut versuchen
          </PrimaerKnopf>
        }
      />
    );
  } else {
    inhalt = (
      <Erfolg
        title="Erledigt."
        text="+3 Taler und +5 Punkte gutgeschrieben."
        symbol="trophy"
        action={weiter}
      />
    );
  }

  return (
    <div
      className={`zustand-probe${tv ? " tvframe" : ""}`}
      data-zustand-kind={kind}
      role={kind === "fehler" ? "alert" : kind === "laden" ? "status" : "region"}
      aria-live={kind === "fehler" ? "assertive" : kind === "laden" ? "polite" : undefined}
      aria-label={`Zustand: ${kind}`}
    >
      <div className="zustand-probe__frame">{inhalt}</div>
    </div>
  );
}
