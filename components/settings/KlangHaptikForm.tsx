"use client";

/**
 * W6 P6: Einstellungen für Klang und Haptik auf diesem Gerät.
 * Klang an/aus (vier ruhige Töne, nur nach Geste) und Haptik dreistufig
 * (aus, ruhig, voll). Alles liegt in localStorage; nichts geht ins Netz.
 */
import { useCallback, useEffect, useState } from "react";
import { leseSprache, spracheImBrowser, t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import {
  leseKlangPref,
  schreibeKlangPref,
  spieleRuhigenTon,
  type KlangPref,
} from "@/lib/audio/ruhigeToene";
import {
  HAPTIK_STUFEN,
  leseHaptikStufe,
  schreibeHaptikStufe,
  vibriereMitStufe,
  type HaptikStufe,
} from "@/lib/game/haptik";
import "./klang-haptik.css";

const STUFE_LABEL: Record<HaptikStufe, string> = {
  aus: "Aus",
  ruhig: "Ruhig",
  voll: "Voll",
};

const STUFE_TEXT: Record<HaptikStufe, string> = {
  aus: "kha.stufeAus",
  ruhig: "kha.stufeRuhig",
  voll: "kha.stufeVoll",
};

export default function KlangHaptikForm() {
  const [klang, setKlang] = useState<KlangPref>("an");
  const [haptik, setHaptik] = useState<HaptikStufe>("ruhig");
  const [geladen, setGeladen] = useState(false);
  const [sprache, setSprache] = useState<Sprache>("de");

  useEffect(() => {
    setKlang(leseKlangPref());
    setHaptik(leseHaptikStufe());
    // W7 P2: Sprache aus dem eigenen Cookie (gleiche Wahl wie am Server).
    try {
      setSprache(leseSprache(spracheImBrowser()));
    } catch {
      setSprache("de");
    }
    setGeladen(true);
  }, []);

  const schalteKlang = useCallback(() => {
    const naechste: KlangPref = klang === "an" ? "aus" : "an";
    setKlang(naechste);
    schreibeKlangPref(naechste);
    if (naechste === "an") {
      // Hörprobe nur aus der Geste heraus.
      spieleRuhigenTon("erledigt", { geste: true, pref: naechste });
    }
  }, [klang]);

  const waehleHaptik = useCallback((stufe: HaptikStufe) => {
    setHaptik(stufe);
    schreibeHaptikStufe(stufe);
    if (stufe !== "aus") vibriereMitStufe("tippen", stufe);
  }, []);

  return (
    <div className="kha" data-klang-haptik data-klang-haptik-geladen={geladen ? "true" : "false"}>
      <div className="kha__zeile">
        <div className="kha__text">
          <p className="kha__titel">{t(sprache, "kha.klang")}</p>
          <p className="kha__hinweis">{t(sprache, "kha.hinweis")}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={klang === "an"}
          aria-label={t(sprache, "kha.klang")}
          className={klang === "an" ? "kha__schalter is-an" : "kha__schalter"}
          data-klang-schalter
          data-klang-an={klang === "an" ? "true" : "false"}
          onClick={schalteKlang}
        >
          <span className="kha__knopf" aria-hidden="true" />
          <span className="kha__stand">{klang === "an" ? t(sprache, "kha.an") : t(sprache, "kha.aus")}</span>
        </button>
      </div>

      <div className="kha__zeile kha__zeile--spalte">
        <p className="kha__titel">{t(sprache, "kha.haptik")}</p>
        <div className="kha__stufen" role="radiogroup" aria-label={t(sprache, "kha.haptik")}>
          {HAPTIK_STUFEN.map((stufe) => {
            const aktiv = haptik === stufe;
            return (
              <button
                key={stufe}
                type="button"
                role="radio"
                aria-checked={aktiv}
                className={aktiv ? "kha__stufe is-aktiv" : "kha__stufe"}
                data-haptik-stufe={stufe}
                data-aktiv={aktiv ? "true" : "false"}
                onClick={() => waehleHaptik(stufe)}
              >
                {t(sprache, STUFE_TEXT[stufe]) || STUFE_LABEL[stufe]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
