/**
 * Die sichtbare Brettfläche: 32 Felder im 9×9-Raster mit Messing-Symbol und
 * Feldnamen, in der Mitte Titel und die Figuren auf Start. Wird in der 3D-
 * Ansicht und im 2D-Rückfall identisch benutzt – die 3D-Ebene liefert nur
 * Holz, Licht und Rahmen darunter.
 */
import {
  ACTIVITY_BRETT_FELDER_LISTE,
  ACTIVITY_BRETT_GRID,
  ACTIVITY_FELD_LABEL,
} from "@/lib/activity/brett";
import type { ActivityFarbe, ActivityFigurKey } from "@/lib/activity/figuren";
import { BrettFeldSymbol, BrettFigur } from "./BrettSymbole";

export interface ActivityBrettSpieler {
  id: string;
  name: string;
  farbe: ActivityFarbe;
  figur: ActivityFigurKey;
  bereit?: boolean;
}

export default function ActivityBrettBoard({
  spieler,
}: {
  spieler: readonly ActivityBrettSpieler[];
}) {
  return (
    <div
      className="act-brett__brett"
      data-act-brett-board
      data-act-brett-spalten={ACTIVITY_BRETT_GRID}
      aria-label={`Spielbrett mit ${ACTIVITY_BRETT_FELDER_LISTE.length} Feldern`}
    >
      {ACTIVITY_BRETT_FELDER_LISTE.map((feld) => (
        <div
          key={feld.index}
          className={
            feld.typ === "start"
              ? "act-brett__feld act-brett__feld--start"
              : feld.typ === "ziel"
                ? "act-brett__feld act-brett__feld--ziel"
                : "act-brett__feld"
          }
          style={{ gridColumn: feld.col + 1, gridRow: feld.row + 1 }}
          data-act-brett-feld={feld.index + 1}
          data-act-brett-typ={feld.typ}
          data-act-brett-feldname={feld.label}
          aria-label={`Feld ${feld.index + 1}: ${ACTIVITY_FELD_LABEL[feld.typ]}`}
        >
          {feld.typ === "start" && spieler.length > 0 ? (
            <span className="act-brett__feldfiguren" aria-hidden="true">
              {spieler.slice(0, 5).map((person) => (
                <BrettFigur key={person.id} farbe={person.farbe} className="act-brett__feldfigur" />
              ))}
            </span>
          ) : null}
          <BrettFeldSymbol typ={feld.typ} className="act-brett__symbol" />
          <span className="act-brett__feldname">{feld.label}</span>
        </div>
      ))}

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
    </div>
  );
}
