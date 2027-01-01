"use client";

/**
 * W5 P13: Fertige Aufgaben-Pakete zum Einfügen mit einem Tipp. Jede Kachel
 * zeigt Titel, Bereich und Anzahl; „Vorschau" öffnet die ruhige Aufgabenliste,
 * „Einfügen" legt das Paket ohne Dopplungen an. Statuszeile nennt das Ergebnis.
 * W8 P1: Texte und Raumnamen in der gewählten Sprache.
 */
import { useActionState, useState } from "react";
import { AUFGABEN_PAKETE, paketAnzahl, paketVorschau, type PaketStand } from "@/lib/vorlagen/pakete";
import { paketEinfuegenAction, type PaketImportErgebnis } from "@/lib/vorlagen/paketActions";
import { mitWerten, t } from "@/lib/i18n/sprache";
import { raumName } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";
import "./vorlagen-pakete.css";

export default function VorlagenPakete({ stand }: { stand: PaketStand }) {
  const sprache = useSprache();
  const [state, formAction, pending] = useActionState(paketEinfuegenAction, null);
  const [offen, setOffen] = useState<string | null>(null);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
  const vorschauMeta = (punkte: string, meta: string) => {
    if (sprache !== "en") return `${punkte} · ${meta}`;
    return `${punkte.replace("Punkte", "points")} · ${meta.replace("Min", "min").replace("Foto", "Photo")}`;
  };
  const statusText = (s: PaketImportErgebnis) => {
    if (!s.ok) return tr("vorlagen.fehler");
    if (s.eingefuegt > 0) return tr("vorlagen.eingefuegt", { n: s.eingefuegt });
    return tr("vorlagen.schonDa");
  };

  return (
    <section className="vpakete" aria-label={tr("vorlagen.pakete")} data-vorlage-pakete>
      <header className="vpakete__kopf">
        <h2 className="vpakete__titel">{tr("vorlagen.pakete")}</h2>
      </header>

      {state ? (
        <p
          className={`vpakete__status${state.ok ? "" : " is-fehler"}`}
          role="status"
          data-vorlage-status
          data-vorlage-status-paket={state.paketKey}
        >
          {statusText(state)}
        </p>
      ) : null}

      <ul className="vpakete__liste" role="list">
        {AUFGABEN_PAKETE.map((paket) => {
          const anzahl = paketAnzahl(paket, stand);
          const istOffen = offen === paket.key;
          const vorschauId = `vpaket-vorschau-${paket.key}`;
          return (
            <li key={paket.key} className="vpakete__kachel" data-vorlage-paket={paket.key}>
              <div className="vpakete__zeile">
                <div className="vpakete__text">
                  <h3 className="vpakete__name">{raumName(sprache, paket.titel)}</h3>
                  <p className="vpakete__meta">
                    {raumName(sprache, paket.bereich)} · {tr("vorlagen.aufgaben", { n: paket.aufgaben.length })}
                    {anzahl > 0 ? ` · ${tr("vorlagen.eingefuegt", { n: anzahl })}` : ""}
                  </p>
                </div>
                <div className="vpakete__knoepfe">
                  <button
                    type="button"
                    className="vpakete__knopf vpakete__knopf--leise"
                    data-vorlage-vorschau-button
                    aria-expanded={istOffen}
                    aria-controls={vorschauId}
                    onClick={() => setOffen(istOffen ? null : paket.key)}
                  >
                    {istOffen ? tr("vorlagen.schliessen") : tr("vorlagen.vorschau")}
                  </button>
                  <form action={formAction}>
                    <input type="hidden" name="paket" value={paket.key} />
                    <button
                      type="submit"
                      className="vpakete__knopf"
                      data-vorlage-einfuegen
                      disabled={pending}
                    >
                      {pending ? tr("vorlagen.speichert") : tr("vorlagen.einfuegen")}
                    </button>
                  </form>
                </div>
              </div>

              {istOffen ? (
                <ul className="vpakete__vorschau" id={vorschauId} data-vorlage-vorschau={paket.key}>
                  {paketVorschau(paket).map((zeile) => (
                    <li key={zeile.key} className="vpakete__aufgabe" data-vorlage-aufgabe={zeile.key}>
                      <span className="vpakete__aufgabe-titel">{zeile.title}</span>
                      <span className="vpakete__aufgabe-meta">{vorschauMeta(zeile.punkte, zeile.meta)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
