"use client";

/**
 * W6 P6: Einstellungen für Klang und Haptik auf diesem Gerät.
 * Klang an/aus (vier ruhige Töne, nur nach Geste) und Haptik dreistufig
 * (aus, ruhig, voll). Alles liegt in localStorage; nichts geht ins Netz.
 */
import { useCallback, useEffect, useState } from "react";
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

export default function KlangHaptikForm() {
  const [klang, setKlang] = useState<KlangPref>("an");
  const [haptik, setHaptik] = useState<HaptikStufe>("ruhig");
  const [geladen, setGeladen] = useState(false);

  useEffect(() => {
    setKlang(leseKlangPref());
    setHaptik(leseHaptikStufe());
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
          <p className="kha__titel">Klang</p>
          <p className="kha__hinweis">Vier ruhige Töne: Erledigt, Fehler, Runde, Sieg. Gilt auf diesem Gerät.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={klang === "an"}
          aria-label="Klang"
          className={klang === "an" ? "kha__schalter is-an" : "kha__schalter"}
          data-klang-schalter
          data-klang-an={klang === "an" ? "true" : "false"}
          onClick={schalteKlang}
        >
          <span className="kha__knopf" aria-hidden="true" />
          <span className="kha__stand">{klang === "an" ? "an" : "aus"}</span>
        </button>
      </div>

      <div className="kha__zeile kha__zeile--spalte">
        <p className="kha__titel">Haptik</p>
        <div className="kha__stufen" role="radiogroup" aria-label="Haptik">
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
                {STUFE_LABEL[stufe]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
