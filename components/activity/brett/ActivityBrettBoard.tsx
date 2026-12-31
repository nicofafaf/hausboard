/**
 * Die sichtbare Brettfläche: 18, 32 oder 48 Felder als 16:9-Schlange.
 * Felder, Pfad mit weichen Kurven, Offene-Runde-Markierung und Figurenplätze
 * kommen aus `activityBrettLayout(laenge)` – dieselbe Quelle wie die Engine.
 * Die 3D-Ebene liefert nur Holztisch und Licht; Felder und Figuren liegen in
 * 3D und 2D auf derselben SVG-/DOM-Schicht.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ACTIVITY_FELD_LABEL,
  activityBrettLayout,
  activityFigurenPlaetze,
} from "@/lib/activity/brett";
import type { ActivityFarbe, ActivityFigurKey } from "@/lib/activity/figuren";
import { BrettFeldSymbol, BrettFigur } from "./BrettSymbole";

export interface ActivityBrettSpieler {
  id: string;
  name: string;
  farbe: ActivityFarbe;
  figur: ActivityFigurKey;
  bereit?: boolean;
  /** 0-basierter Stand auf dem Brett (0 = Start). */
  feld?: number;
  punkte?: number;
  /** Kurze Choreografie nach dem Jury-Urteil. */
  chor?: "ok" | "verstoss" | null;
  chorSchritt?: number;
  chorPhase?: "hitstop" | "antizipation" | "laufen" | "ziel" | "pose" | "verstoss" | null;
}

export default function ActivityBrettBoard({
  spieler,
  modus = "vorschau",
  laenge = 32,
  zielIndex: zielIndexProp = null,
  aktivId = null,
  zielFeld = null,
  fokusFeld = null,
  endspurt = false,
  mitte = null,
}: {
  spieler: readonly ActivityBrettSpieler[];
  modus?: "vorschau" | "spiel";
  laenge?: number;
  zielIndex?: number | null;
  aktivId?: string | null;
  zielFeld?: number | null;
  fokusFeld?: number | null;
  endspurt?: boolean;
  mitte?: ReactNode;
}) {
  const imSpiel = modus === "spiel";
  const layout = activityBrettLayout(laenge);
  // Felder bleiben echte Quadrate: Höhe in Prozent richtet sich nach dem
  // tatsächlichen Seitenverhältnis der Brettfläche.
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [seitenverhaeltnis, setSeitenverhaeltnis] = useState(2.2);
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const messen = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSeitenverhaeltnis(r.width / r.height);
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const feldHoehe = (wPct: number) => Math.min(wPct * seitenverhaeltnis, 24);
  const L = layout.laenge;
  const zielIndex = Math.max(0, Math.min(layout.zielIndex, zielIndexProp ?? layout.zielIndex));
  const kompakt = L >= 48;
  const SALON_FIGUREN = ["wettmeister", "kleine-flamme", "talerhueter", "mondwaechter"];

  // Wer auf demselben Feld steht, bekommt einen eigenen Platz im 2×2-Raster.
  const aufFeld = new Map<number, string[]>();
  for (const person of spieler) {
    const feld = Math.max(0, Math.min(zielIndex, Math.trunc(person.feld ?? 0)));
    const liste = aufFeld.get(feld) ?? [];
    liste.push(person.id);
    aufFeld.set(feld, liste);
  }

  return (
    <div
      ref={boardRef}
      className={`act-brett__brett act-brett__brett--${L}${endspurt ? " act-brett__brett--endspurt" : ""}`}
      data-act-brett-board
      data-act-brett-modus={modus}
      data-act-brett-laenge={L}
      data-act-brett-spalten={layout.spalten}
      data-act-brett-reihen={layout.reihen.join("/")}
      aria-label={`Spielbrett mit ${layout.felder.length} Feldern`}
    >
      <svg
        className="act-brett__pfad"
        viewBox="0 0 1000 420"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path className="act-brett__pfadspur" d={layout.pfad} />
        {endspurt ? <path className="act-brett__pfadlicht" d={layout.pfad} /> : null}
      </svg>

      {layout.felder.map((feld) => {
        const markiert = imSpiel && zielFeld !== null && zielFeld === feld.index;
        const imFokus = imSpiel && fokusFeld !== null && fokusFeld === feld.index;
        const imEndspurt = endspurt && feld.index >= layout.endspurtAb;
        return (
          <div
            key={feld.index}
            className={[
              "act-brett__feld",
              feld.typ === "start"
                ? "act-brett__feld--start"
                : feld.typ === "ziel" || feld.index === zielIndex
                  ? "act-brett__feld--ziel"
                  : "",
              feld.offeneRunde ? "act-brett__feld--doppel" : "",
              kompakt ? "act-brett__feld--kompakt" : "",
              markiert ? "act-brett__feld--markiert" : "",
              imFokus ? "act-brett__feld--fokus" : "",
              imEndspurt ? "act-brett__feld--endspurt" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              {
                left: `${feld.xPct}%`,
                top: `${feld.yPct}%`,
                width: `${feld.wPct}%`,
                height: `${feldHoehe(feld.wPct)}%`,
              } as CSSProperties
            }
            data-act-brett-feld={feld.index + 1}
            data-act-brett-typ={feld.typ}
            data-act-brett-feldname={feld.label}
            data-act-brett-offene-runde={feld.offeneRunde ? "true" : undefined}
            data-act-brett-ziel={markiert ? "true" : undefined}
            data-act-brett-feld-fokus={imFokus ? "true" : undefined}
            aria-label={`Feld ${feld.index + 1}: ${ACTIVITY_FELD_LABEL[feld.typ]}${
              feld.offeneRunde ? " · Offene Runde, 6 Punkte" : ""
            }${markiert ? " · Zielfeld" : ""}`}
          >
            {!imSpiel && feld.typ === "start" && spieler.length > 0 ? (
              <span className="act-brett__feldfiguren" aria-hidden="true">
                {spieler.slice(0, 4).map((person) => (
                  <BrettFigur key={person.id} farbe={person.farbe} className="act-brett__feldfigur" />
                ))}
              </span>
            ) : null}
            <BrettFeldSymbol typ={feld.typ} className="act-brett__symbol" />
            {feld.offeneRunde ? (
              <span className="act-brett__sechs" aria-hidden="true">
                6
              </span>
            ) : null}
            {kompakt ? (
              <span className="act-brett__nummer act-brett__nummer--gross" data-act-brett-nummer>
                {feld.index + 1}
              </span>
            ) : (
              <>
                <span className="act-brett__feldname">{feld.label}</span>
                <span className="act-brett__nummer" data-act-brett-nummer>
                  {feld.index + 1}
                </span>
              </>
            )}
          </div>
        );
      })}

      {imSpiel ? (
        <div className="act-brett__figurenschicht" data-act-brett-figurenschicht>
          {spieler.map((person) => {
            const feldIndex = Math.max(0, Math.min(zielIndex, Math.trunc(person.feld ?? 0)));
            const feld = layout.felder[feldIndex]!;
            const gruppe = aufFeld.get(feldIndex) ?? [person.id];
            const pos = Math.max(0, gruppe.indexOf(person.id));
            const plaetze = activityFigurenPlaetze(gruppe.length);
            const platz = plaetze[pos] ?? plaetze[0]!;
            const links = feld.xPct + platz.dx * feld.wPct;
            const oben = feld.yPct + platz.dy * feldHoehe(feld.wPct);
            const aktiv = person.id === aktivId;
            return (
              <span
                key={`${person.id}:${person.chor ?? ""}:${person.chorPhase ?? ""}:${person.chorSchritt ?? 0}`}
                className={[
                  "act-brett__boardfigur",
                  aktiv ? "act-brett__boardfigur--aktiv" : "",
                  gruppe.length >= 3 ? "act-brett__boardfigur--mehr" : "",
                  person.chor ? `act-brett__boardfigur--chor-${person.chor}` : "",
                  person.chorPhase ? `act-brett__boardfigur--${person.chorPhase}` : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ left: `${links}%`, top: `${oben}%` } as CSSProperties}
                data-act-brett-board-figur={person.id}
                data-act-brett-board-name={person.name}
                data-act-brett-board-farbe={person.farbe}
                data-act-brett-position={feldIndex + 1}
                data-act-brett-platz={pos + 1}
                data-act-brett-aktiv={aktiv ? "true" : "false"}
                title={person.name}
              >
                {SALON_FIGUREN.includes(String(person.figur)) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="act-brett__boardfigursvg act-brett__boardfigurbild"
                    src={`/art/salon/figur-${String(person.figur)}.webp`}
                    alt=""
                    width={48}
                    height={48}
                    aria-hidden="true"
                  />
                ) : (
                  <BrettFigur farbe={person.farbe} className="act-brett__boardfigursvg" />
                )}
              </span>
            );
          })}
        </div>
      ) : null}

      {imSpiel ? (
        mitte
      ) : (
        <div className="act-brett__mitte">
          <div className="act-brett__titel">
            <p className="act-brett__kicker">Activity</p>
            <p className="act-brett__unter">{layout.felder.length} Felder · Schlange von Start bis Ziel</p>
          </div>

          <section className="act-brett__startbox" data-act-brett-start aria-label="Figuren auf Start">
            <h3 className="act-brett__starthead">
              Auf Start
              <span className="act-brett__startcount" data-act-brett-anzahl>
                {spieler.length}
              </span>
            </h3>
            {spieler.length === 0 ? (
              <p className="act-brett__leer">Noch keine Figuren auf dem Startfeld.</p>
            ) : (
              <ul className="act-brett__startliste" data-act-brett-figuren>
                {spieler.map((person) => (
                  <li
                    key={person.id}
                    className="act-brett__startperson"
                    data-act-brett-figur={person.id}
                    data-act-brett-farbe={person.farbe}
                    data-act-brett-name={person.name}
                  >
                    <BrettFigur farbe={person.farbe} className="act-brett__startfigur" />
                    <span className="act-brett__startname">{person.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
