import type { RueckblickPerson } from "@/lib/haushalt/wochenzielRueckblick";
import { t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import "./wochenziel-rueckblick.css";

/**
 * W6 P4: Wochenziel-Block für die Wochenrückblick-Seite. Ruhige Messingbalken
 * je Person, ohne Leuchten, ohne Neon, ohne Gelb. Text ab 16 px.
 */
export default function WochenzielRueckblick({
  zeilen,
  satz,
  erreicht,
  sprache = "de",
}: {
  zeilen: RueckblickPerson[];
  satz: string;
  erreicht: number;
  sprache?: Sprache;
}) {
  if (zeilen.length === 0) return null;
  return (
    <section className="wzrueck" data-wochenziel-rueckblick data-wochenziel-erreicht={erreicht}>
      <h2 className="wzrueck__titel">{t(sprache, "wochenziel.titel")}</h2>
      {zeilen.map((zeile) => (
        <div
          key={zeile.id}
          className="wzrueck__zeile"
          data-wochenziel-person={zeile.id}
          data-wochenziel-erreicht={zeile.erreicht ? "true" : "false"}
          data-wochenziel-prozent={zeile.prozent}
        >
          <div className="wzrueck__kopf">
            <span className="wzrueck__name">{zeile.name}</span>
            <span className="wzrueck__wert">
              {zeile.text}
              <span className="wzrueck__zustand"> · {zeile.zustand}</span>
            </span>
          </div>
          <div
            className="wzrueck__balken"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={zeile.prozent}
            aria-label={`${zeile.name}: ${zeile.text}`}
          >
            <span
              className={zeile.erreicht ? "wzrueck__fuell is-erreicht" : "wzrueck__fuell"}
              style={{ width: `${zeile.prozent}%` }}
            />
          </div>
        </div>
      ))}
      <p className="wzrueck__satz" data-wochenziel-satz>
        {satz}
      </p>
    </section>
  );
}
