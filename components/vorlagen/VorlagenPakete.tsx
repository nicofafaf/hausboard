"use client";

/**
 * W5 P13: Fertige Aufgaben-Pakete zum Einfügen mit einem Tipp. Jede Kachel
 * zeigt Titel, Bereich und Anzahl; „Vorschau" öffnet die ruhige Aufgabenliste,
 * „Einfügen" legt das Paket ohne Dopplungen an. Statuszeile nennt das Ergebnis.
 */
import { useActionState, useState } from "react";
import { AUFGABEN_PAKETE, paketAnzahl, paketVorschau, type PaketStand } from "@/lib/vorlagen/pakete";
import { paketEinfuegenAction, type PaketImportErgebnis } from "@/lib/vorlagen/paketActions";
import "./vorlagen-pakete.css";

export default function VorlagenPakete({ stand }: { stand: PaketStand }) {
  const [state, formAction, pending] = useActionState(paketEinfuegenAction, null);
  const [offen, setOffen] = useState<string | null>(null);

  return (
    <section className="vpakete" aria-label="Aufgaben-Pakete" data-vorlage-pakete>
      <header className="vpakete__kopf">
        <h2 className="vpakete__titel">Aufgaben-Pakete</h2>
      </header>

      {state ? (
        <p
          className={`vpakete__status${state.ok ? "" : " is-fehler"}`}
          role="status"
          data-vorlage-status
          data-vorlage-status-paket={state.paketKey}
        >
          {state.meldung}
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
                  <h3 className="vpakete__name">{paket.titel}</h3>
                  <p className="vpakete__meta">
                    {paket.bereich} · {paket.aufgaben.length} Aufgaben{anzahl > 0 ? ` · ${anzahl} eingefügt` : ""}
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
                    {istOffen ? "Schließen" : "Vorschau"}
                  </button>
                  <form action={formAction}>
                    <input type="hidden" name="paket" value={paket.key} />
                    <button
                      type="submit"
                      className="vpakete__knopf"
                      data-vorlage-einfuegen
                      disabled={pending}
                    >
                      {pending ? "Speichert" : "Einfügen"}
                    </button>
                  </form>
                </div>
              </div>

              {istOffen ? (
                <ul className="vpakete__vorschau" id={vorschauId} data-vorlage-vorschau={paket.key}>
                  {paketVorschau(paket).map((zeile) => (
                    <li key={zeile.key} className="vpakete__aufgabe" data-vorlage-aufgabe={zeile.key}>
                      <span className="vpakete__aufgabe-titel">{zeile.title}</span>
                      <span className="vpakete__aufgabe-meta">
                        {zeile.punkte} · {zeile.meta}
                      </span>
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
