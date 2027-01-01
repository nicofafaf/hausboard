"use client";

/**
 * W5 P2: Eigene Activity-Begriffe am Handy. Eingabefeld mit Knopf
 * „Hinzufügen“, Liste mit Ersteller; Löschen sieht nur der Admin.
 * Ruhige Fehlermeldungen, keine Erklärtexte.
 */
import { useActionState } from "react";
import {
  addEigenerBegriffAction,
  deleteEigenerBegriffAction,
  type EigenerBegriffErgebnis,
} from "@/lib/activity/eigeneActions";
import "./activity-begriffe.css";

export interface EigenerBegriffZeile {
  id: string;
  begriff: string;
  createdByName: string;
}

export default function ActivityEigeneBegriffe({
  begriffe,
  istAdmin,
}: {
  begriffe: EigenerBegriffZeile[];
  istAdmin: boolean;
}) {
  const [zustand, formAction, laeuft] = useActionState<EigenerBegriffErgebnis | null, FormData>(
    addEigenerBegriffAction,
    null,
  );

  return (
    <section className="actb" data-actb aria-label="Eigene Activity-Begriffe">
      <form className="actb__form" action={formAction} data-actb-form>
        <label className="actb__label" htmlFor="actb-begriff">
          Neuer Begriff
        </label>
        <div className="actb__row">
          <input
            id="actb-begriff"
            className="actb__input"
            name="begriff"
            type="text"
            maxLength={40}
            minLength={2}
            autoComplete="off"
            placeholder="z. B. Hausputz"
            required
            data-actb-input
          />
          <button
            type="submit"
            className="actb__btn actb__btn--gold"
            disabled={laeuft}
            data-actb-add
          >
            {laeuft ? "Speichert" : "Hinzufügen"}
          </button>
        </div>
        {zustand ? (
          <p
            className={zustand.ok ? "actb__meldung" : "actb__meldung actb__meldung--fehler"}
            role="status"
            data-actb-meldung={zustand.ok ? "ok" : "fehler"}
          >
            {zustand.message}
          </p>
        ) : null}
      </form>

      <h2 className="actb__titel" data-actb-anzahl={begriffe.length}>
        {begriffe.length === 1 ? "1 eigener Begriff" : `${begriffe.length} eigene Begriffe`}
      </h2>

      {begriffe.length === 0 ? (
        <p className="actb__leer" data-actb-leer>
          Noch keine eigenen Begriffe.
        </p>
      ) : (
        <ul className="actb__liste" data-actb-liste>
          {begriffe.map((eintrag) => (
            <li key={eintrag.id} className="actb__zeile" data-actb-zeile>
              <span className="actb__wort">
                <span className="actb__name">{eintrag.begriff}</span>
                <span className="actb__meta">von {eintrag.createdByName}</span>
              </span>
              {istAdmin ? (
                <form action={deleteEigenerBegriffAction}>
                  <input type="hidden" name="id" value={eintrag.id} />
                  <button
                    type="submit"
                    className="actb__btn actb__btn--leise"
                    data-actb-delete
                    aria-label={`${eintrag.begriff} löschen`}
                  >
                    Löschen
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
