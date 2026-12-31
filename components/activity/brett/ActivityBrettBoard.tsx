/**
 * Die sichtbare Brettfläche: 32 Felder im 9×9-Raster mit Messing-Symbol und
 * Feldnamen. Vorschau (Lobby) zeigt alle Figuren auf Start, die Brettrunde
 * setzt jede Figur auf ihr Feld und markiert das Zielfeld. Wird in der 3D-
 * Ansicht und im 2D-Rückfall identisch benutzt – die 3D-Ebene liefert nur
 * Holz, Licht und Rahmen darunter.
 */
import type { CSSProperties, ReactNode } from "react";
import {
  ACTIVITY_BRETT_FELDER_LISTE,
  ACTIVITY_BRETT_GRID,
  ACTIVITY_FELD_LABEL,
  activityBrettFeld,
} from "@/lib/activity/brett";
import type { ActivityFarbe, ActivityFigurKey } from "@/lib/activity/figuren";
import { BrettFeldSymbol, BrettFigur } from "./BrettSymbole";

export interface ActivityBrettSpieler {
  id: string;
  name: string;
  farbe: ActivityFarbe;
  figur: ActivityFigurKey;
  bereit?: boolean;
  /** 0-basierter Stand auf dem Rundweg (0 = Start). */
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
  aktivId = null,
  zielFeld = null,
  fokusFeld = null,
  mitte = null,
}: {
  spieler: readonly ActivityBrettSpieler[];
  modus?: "vorschau" | "spiel";
  aktivId?: string | null;
  zielFeld?: number | null;
  fokusFeld?: number | null;
  mitte?: ReactNode;
}) {
  const imSpiel = modus === "spiel";
  // Wer auf demselben Feld steht, rückt leicht zur Seite, damit alle sichtbar bleiben.
  const aufFeld = new Map<number, string[]>();
  for (const person of spieler) {
    const feld = ((person.feld ?? 0) % 32 + 32) % 32;
    const liste = aufFeld.get(feld) ?? [];
    liste.push(person.id);
    aufFeld.set(feld, liste);
  }

  return (
    <div
      className="act-brett__brett"
      data-act-brett-board
      data-act-brett-modus={modus}
      data-act-brett-spalten={ACTIVITY_BRETT_GRID}
      aria-label={`Spielbrett mit ${ACTIVITY_BRETT_FELDER_LISTE.length} Feldern`}
    >
      {ACTIVITY_BRETT_FELDER_LISTE.map((feld) => {
        const markiert = imSpiel && zielFeld !== null && zielFeld === feld.index;
        const imFokus = imSpiel && fokusFeld !== null && fokusFeld === feld.index;
        return (
          <div
            key={feld.index}
            className={[
              "act-brett__feld",
              feld.typ === "start"
                ? "act-brett__feld--start"
                : feld.typ === "ziel"
                  ? "act-brett__feld--ziel"
                  : "",
              markiert ? "act-brett__feld--markiert" : "",
              imFokus ? "act-brett__feld--fokus" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={{ gridColumn: feld.col + 1, gridRow: feld.row + 1 }}
            data-act-brett-feld={feld.index + 1}
            data-act-brett-typ={feld.typ}
            data-act-brett-feldname={feld.label}
            data-act-brett-ziel={markiert ? "true" : undefined}
            data-act-brett-feld-fokus={imFokus ? "true" : undefined}
            aria-label={`Feld ${feld.index + 1}: ${ACTIVITY_FELD_LABEL[feld.typ]}${
              markiert ? " · Zielfeld" : ""
            }`}
          >
            {!imSpiel && feld.typ === "start" && spieler.length > 0 ? (
              <span className="act-brett__feldfiguren" aria-hidden="true">
                {spieler.slice(0, 5).map((person) => (
                  <BrettFigur key={person.id} farbe={person.farbe} className="act-brett__feldfigur" />
                ))}
              </span>
            ) : null}
            <BrettFeldSymbol typ={feld.typ} className="act-brett__symbol" />
            <span className="act-brett__feldname">{feld.label}</span>
          </div>
        );
      })}

      {imSpiel ? (
        <div className="act-brett__figurenschicht" data-act-brett-figurenschicht>
          {spieler.map((person) => {
            const feldIndex = ((person.feld ?? 0) % 32 + 32) % 32;
            const feld = activityBrettFeld(feldIndex);
            const gruppe = aufFeld.get(feldIndex) ?? [person.id];
            const pos = Math.max(0, gruppe.indexOf(person.id));
            // Oben rechts im Feld steht die Figur frei von Symbol und Name;
            // mehrere Figuren auf demselben Feld rücken nach unten.
            const links = ((feld.col + 0.86) / 9) * 100;
            const oben = ((feld.row + 0.14 + pos * 0.24) / 9) * 100;
            const aktiv = person.id === aktivId;
            return (
              <span
                key={`${person.id}:${person.chor ?? ""}:${person.chorPhase ?? ""}:${person.chorSchritt ?? 0}`}
                className={
                  aktiv
                    ? `act-brett__boardfigur act-brett__boardfigur--aktiv${person.chor ? ` act-brett__boardfigur--chor-${person.chor}` : ""}${person.chorPhase ? ` act-brett__boardfigur--${person.chorPhase}` : ""}`
                    : `act-brett__boardfigur${person.chor ? ` act-brett__boardfigur--chor-${person.chor}` : ""}${person.chorPhase ? ` act-brett__boardfigur--${person.chorPhase}` : ""}`
                }
                style={{ left: `${links}%`, top: `${oben}%` } as CSSProperties}
                data-act-brett-board-figur={person.id}
                data-act-brett-board-name={person.name}
                data-act-brett-board-farbe={person.farbe}
                data-act-brett-position={feldIndex + 1}
                data-act-brett-aktiv={aktiv ? "true" : "false"}
                title={person.name}
              >
                <BrettFigur farbe={person.farbe} className="act-brett__boardfigursvg" />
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
            <p className="act-brett__unter">32 Felder · Rundweg von Start bis Ziel</p>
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
