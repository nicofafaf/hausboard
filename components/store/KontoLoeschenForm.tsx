"use client";

/**
 * W6 P12: Formular zur Kontolöschung. Verlangt das Bestätigungswort und
 * zeigt Fehler ruhig in warmem Licht (kein Gelb).
 */
import { useActionState } from "react";
import { kontoloeschenAction, type KontoLoeschenState } from "@/lib/store/kontoActions";
import { t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import "./store.css";

export default function KontoLoeschenForm({ sprache }: { sprache: Sprache }) {
  const [state, action, pending] = useActionState<KontoLoeschenState, FormData>(kontoloeschenAction, null);
  const fehler =
    state && !state.ok
      ? state.fehler === "bestaetigung"
        ? t(sprache, "konto.fehlerBestaetigung")
        : state.fehler === "admin"
          ? t(sprache, "konto.fehlerAdmin")
          : t(sprache, "konto.fehlerAllgemein")
      : null;

  return (
    <form action={action} className="store__form" data-konto-form>
      <label className="store__field">
        <span className="store__label">{t(sprache, "konto.bestaetigungLabel")}</span>
        <input
          className="store__input"
          type="text"
          name="bestaetigung"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={t(sprache, "konto.bestaetigungHinweis")}
          required
          data-konto-bestaetigung
        />
      </label>
      {fehler ? (
        <p className="store__fehler" role="alert" data-konto-fehler>
          {fehler}
        </p>
      ) : null}
      <button type="submit" className="store__btn store__btn--warn" disabled={pending} data-konto-loeschen>
        {t(sprache, "konto.knopf")}
      </button>
    </form>
  );
}
