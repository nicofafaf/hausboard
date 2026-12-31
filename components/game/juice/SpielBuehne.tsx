"use client";

/**
 * Die Spielfigur der Salon-Welt als ruhige Begleitfigur in einem Spiel.
 *
 * Liegt fest in einer Ecke über dem Spiel, ohne Text, ohne Knöpfe und ohne
 * Zeigerereignisse. Sie trägt die SVG-Figur mit ihren fünf Zuständen, einen
 * Lichtkegel oder Tisch, und reagiert auf Impulse aus dem Spiel:
 *  - Kopfgeld: Messing-Lichtkegel, Hitstop 280 ms, kurzer Shake, Funken,
 *    dumpfer Bass am Handy.
 *  - Nullstunde: kühler Hochsicherheits-Look, Zylinder rastet ein, dezentes
 *    Ticken unter Zeitdruck, Haptik am Handy.
 *  - Schwarzmarkt: ruhiger Verhandlungstisch, Chips als Messingscheiben,
 *    Walze rollt bei echter Buchung ein, Klang nur dann.
 *  - FamilieParty: Auftritt auf der Bühne, Rundenwechsel über die Juice-Zeiten.
 *
 * Alle Bewegungen stehen unter `prefers-reduced-motion: no-preference` und
 * sind bei reduzierter Bewegung aus. Kein WebGL nötig.
 */
import { useEffect, useRef, useState } from "react";
import Figur from "./Figur";
import Funken from "./Funken";
import Siegel from "./Siegel";
import { FIGUR_NACH_ID, SPIEL_FIGUREN, type FigurZustand } from "@/lib/game/figuren";
import { JUICE } from "@/lib/game/juice";
import { spieleKlang } from "@/lib/game/klang";
import { vibriere } from "@/lib/game/haptik";
import "./juice.css";

export type SpielSchluessel = "kopfgeld" | "nullstunde" | "schwarzmarkt" | "familieparty" | "activity";
export type ImpulsArt =
  | "kopfgeld-gesetzt"
  | "kopfgeld-auszahlung"
  | "zylinder"
  | "handel"
  | "rundenwechsel";

export interface SpielImpuls {
  art: ImpulsArt;
  nr: number;
}

const HITSTOP_KOPFGELD = 280;
const SHAKE_MS = 200;

export default function SpielBuehne({
  spiel,
  zustand = "IDLE",
  impuls = null,
  handy = false,
  ticken = false,
  sieg = false,
  bass = false,
}: {
  spiel: SpielSchluessel;
  zustand?: FigurZustand;
  impuls?: SpielImpuls | null;
  handy?: boolean;
  ticken?: boolean;
  sieg?: boolean;
  bass?: boolean;
}) {
  const figur = SPIEL_FIGUREN[spiel];
  const letzteNr = useRef<number>(impuls?.nr ?? 0);

  // Die Begleitfigur bekommt eine eigene Ecke mit fester Reserve im Layout
  // (siehe juice.css). Die Seite erkennt daran, ob sie TV- oder Handy-Reserve
  // anlegen muss; kein :has() nötig.
  useEffect(() => {
    const wurzel = document.documentElement;
    const art = handy ? "handy" : "tv";
    wurzel.setAttribute("data-spb", art);
    return () => {
      if (wurzel.getAttribute("data-spb") === art) wurzel.removeAttribute("data-spb");
    };
  }, [handy]);
  const [aktiv, setAktiv] = useState<SpielImpuls | null>(null);
  const [hitstop, setHitstop] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (!impuls || impuls.nr === letzteNr.current) return;
    letzteNr.current = impuls.nr;
    setAktiv(impuls);
    const zeiger: number[] = [];
    if (typeof document !== "undefined") {
      const wurzel = document.documentElement;
      if (impuls.art === "kopfgeld-gesetzt" || impuls.art === "kopfgeld-auszahlung") {
        setHitstop(true);
        wurzel.setAttribute("data-juice-hitstop", "an");
        zeiger.push(window.setTimeout(() => {
          setHitstop(false);
          wurzel.removeAttribute("data-juice-hitstop");
        }, HITSTOP_KOPFGELD));
      }
      if (impuls.art === "kopfgeld-auszahlung") {
        setShake(true);
        wurzel.setAttribute("data-juice-shake", "an");
        zeiger.push(window.setTimeout(() => {
          setShake(false);
          wurzel.removeAttribute("data-juice-shake");
        }, SHAKE_MS));
      }
    }
    if (handy) {
      if (impuls.art === "kopfgeld-gesetzt") {
        spieleKlang("druck", { figur });
        vibriere("tippen");
      } else if (impuls.art === "kopfgeld-auszahlung" && bass) {
        spieleKlang("landen", { figur });
        vibriere("aktion");
      } else if (impuls.art === "zylinder") {
        spieleKlang("fokus", { figur });
        vibriere("tippen");
      } else if (impuls.art === "handel") {
        spieleKlang("landen", { figur });
        vibriere("aktion");
      } else if (impuls.art === "rundenwechsel") {
        spieleKlang("fokus", { figur });
        vibriere("tippen");
      }
    } else if (impuls.art === "kopfgeld-auszahlung" && bass) {
      spieleKlang("landen", { figur });
    }
    const aus = window.setTimeout(() => setAktiv(null), JUICE.funken.dauer + 120);
    zeiger.push(aus);
    return () => zeiger.forEach((id) => window.clearTimeout(id));
  }, [impuls, handy, bass, figur]);

  const klassen = [
    "spb",
    `spb--${spiel}`,
    handy ? "spb--handy" : "",
    sieg ? "spb--sieg" : "",
    aktiv ? `spb--impuls-${aktiv.art}` : "",
    hitstop ? "spb--hitstop" : "",
    shake ? "spb--shake" : "",
  ].filter(Boolean).join(" ");

  return (
    <div
      className={klassen}
      data-spiel-buehne={spiel}
      data-spiel-figur={figur}
      data-spiel-zustand={zustand}
      data-sp-handy={handy ? "1" : "0"}
      data-sp-ticken={ticken ? "an" : "aus"}
      data-sp-impuls={aktiv ? `${aktiv.art}:${aktiv.nr}` : ""}
      data-sp-hitstop={hitstop ? "an" : "aus"}
      data-sp-shake={shake ? "an" : "aus"}
      data-sp-sieg={sieg ? "an" : "aus"}
      aria-hidden="true"
    >
      <span className="spb__bild" />
      <span className="spb__kegel" />
      <span className="spb__tisch" />
      <span className="spb__tick" />
      <span className="spb__chips"><i /><i /><i /></span>
      <span className="spb__walze"><span className="spb__walzebild" /></span>
      <Figur figur={figur} zustand={zustand} groesse={handy ? 34 : 62} className="spb__figur" />
      <span className="spb__siegel"><Siegel art={FIGUR_NACH_ID[figur].siegel} groesse={handy ? 18 : 26} /></span>
      {aktiv && (aktiv.art === "kopfgeld-auszahlung" || aktiv.art === "kopfgeld-gesetzt" || aktiv.art === "handel" || aktiv.art === "zylinder") ? (
        <span className="spb__funken">
          <Funken art={spiel === "kopfgeld" ? "funken" : spiel === "familieparty" ? "goldstaub" : "staub"} ausloeser={aktiv.nr} anzahl={spiel === "kopfgeld" ? 10 : 8} seed={aktiv.nr + 3} />
        </span>
      ) : null}
    </div>
  );
}
