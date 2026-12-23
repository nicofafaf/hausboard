import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";
import type { MuellKarteView } from "@/lib/muell/karte";
import "./muell.css";

/**
 * Müllkarte für /tag und /haus: der nächste Termin groß (Wochentag, Datum,
 * Art), darunter die folgenden Termine. Ohne gepflegte Termine steht hier
 * ehrlich „Keine Termine gepflegt“ mit dem Weg zum Nachtragen.
 */
export default function MuellKarte({
  view,
  canEdit,
  compact = false,
}: {
  view: MuellKarteView;
  canEdit: boolean;
  compact?: boolean;
}) {
  const next = view.next;
  // Auf /tag bleibt die Karte kurz: nächster Termin groß, daneben die zwei
  // folgenden; die volle Liste steht auf /haus.
  const following = compact ? view.following.slice(0, 2) : view.following;
  const hiddenCount = compact ? Math.max(0, view.following.length - following.length) : 0;
  return (
    <Karte
      as="section"
      className={compact ? "muellkarte muellkarte--compact" : "muellkarte"}
      aria-label="Müll"
    >
      <header className="muellkarte__head">
        <h2 className="muellkarte__title"><Icon name="trash" size={20} /> Müll</h2>
        {next ? <span className="muellkarte__when">{next.when}</span> : null}
      </header>

      {next ? (
        <>
          <div
            className={`muellkarte__next waste-tone--${next.kinds[0]?.tone ?? "rest"}`}
          >
            <div className="muellkarte__nextdate">
              <span className="muellkarte__weekday">{next.weekday}</span>
              <span className="muellkarte__date">{next.dateShort}</span>
            </div>
            <div className="muellkarte__kinds">
              {next.kinds.map((kind) => (
                <span
                  key={kind.kind}
                  className={`muellkarte__badge waste-tone--${kind.tone}`}
                >
                  {kind.label}
                </span>
              ))}
            </div>
          </div>

          {following.length > 0 ? (
            <ul className="muellkarte__following" aria-label="Danach">
              {following.map((termin) => (
                <li key={termin.date} className="muellkarte__row">
                  <span className="muellkarte__rowdate">
                    {termin.weekdayShort} {termin.dateShort}
                  </span>
                  <span className="muellkarte__rowkinds">
                    {termin.kinds.map((kind) => (
                      <span
                        key={kind.kind}
                        className={`muellkarte__badge waste-tone--${kind.tone}`}
                      >
                        {kind.short}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {hiddenCount > 0 ? (
            <p className="muellkarte__more">Noch {hiddenCount} weitere Termine</p>
          ) : null}
        </>
      ) : (
        <div className="muellkarte__empty">
          <Leer
            title={view.configured ? "Keine kommenden Termine." : "Keine Termine gepflegt."}
            text={
              view.configured
                ? canEdit
                  ? "Für die nächsten Wochen ist nichts eingetragen. Trag einen Termin nach."
                  : "Für die nächsten Wochen ist nichts eingetragen. Nur ein Admin kann Termine nachtragen."
                : canEdit
                  ? "Trag deinen Abfuhrplan ein. Danach erscheinen hier die nächsten Termine."
                  : "Nur ein Admin kann Termine eintragen."
            }
            symbol="trash"
            action={canEdit ? <SekundaerKnopf href="/verwalten?tab=muell">Termine nachtragen</SekundaerKnopf> : undefined}
          />
        </div>
      )}
    </Karte>
  );
}
