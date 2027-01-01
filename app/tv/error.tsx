"use client";

import TvFace from "@/components/tv/TvFace";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";
import { Fehler, PrimaerKnopf } from "@/components/ui/hb";

/** TV-Fehlergrenze: dieselbe ruhige Atmosphäre, Text ≥ 28 px, Ziel ≥ 56 px. */
export default function TvError({
  reset,
  sprache,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** W11 P2: optionale Sprache für die gated Testfläche; sonst zählt der Cookie. */
  sprache?: Sprache;
}) {
  const s = sFuer(useSprache(sprache));
  const detail = s("Die Bühne konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.");
  return (
    <main
      className="tvframe"
      aria-label={s("Fehler am TV")}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <TvFace topic="buehne" />
      <div style={{ position: "relative", zIndex: 1, width: "min(100%, 900px)" }}>
        <Fehler
          title={s("Das hat nicht geklappt.")}
          text={detail}
          action={
            <PrimaerKnopf type="button" onClick={() => reset()}>
              {s("Erneut versuchen")}
            </PrimaerKnopf>
          }
        />
      </div>
    </main>
  );
}
