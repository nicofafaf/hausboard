"use client";

import { useEffect, useRef, useState } from "react";
import ErrorPage from "@/app/error";
import TvError from "@/app/tv/error";
import AusgabenBetrag from "@/components/haushalt/AusgabenBetrag";
import { Fehler, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { sFuer } from "@/lib/i18n/ui";
import { t } from "@/lib/i18n/sprache";
import { CONNECT_ERROR_TEXT } from "@/lib/connect/code";
import { parseEuroBetrag } from "@/lib/haushalt/ausgaben";
import type { Sprache } from "@/lib/i18n/texte";
import "@/app/tv/tv-base.css";
import "@/app/tv/tv-frame.css";
import "@/app/tv/tv-hb.css";
import "@/app/tv/tv-wave-i.css";
import "./testfehler.css";

/**
 * W10 P2: Gated Testfläche (nur über /test-dialoge?test_dialog=fehler und
 * HAUSBOARD_TEST_DIALOGE=1) für Fehler- und Leerzustände in DE und EN.
 * Zeigt die echten Bauteile (Fehlergrenze app/error.tsx, Leer, Fehler) mit
 * den echten Wörterbuchtexten – keine Attrappe mit erfundenen Texten.
 */
const BESCHRIFTUNG = {
  de: {
    titel: "Fehler und leere Zustände",
    grenze: "Fehlergrenze",
    leer: "Leere Zustände",
    meldungen: "Fehlermeldungen",
    versuche: "Erneut versucht: {n}",
    betragUngueltig: "Ungültige Eingabe \u201eabc\u201c",
    betragZugross: "Zu großer Betrag",
  },
  en: {
    titel: "Errors and empty states",
    grenze: "Error boundary",
    leer: "Empty states",
    meldungen: "Error messages",
    versuche: "Tried again: {n}",
    betragUngueltig: "Invalid input \"abc\"",
    betragZugross: "Amount too large",
  },
} as const;

/** W11 P2: Schlüsseltext aus lib/haushalt/ausgaben.ts (dort durch die Regex-Grenze nicht erreichbar). */
const BETRAG_ZU_GROSS = "Der Betrag ist zu groß (höchstens 99.999,99 €).";

export default function FehlerZustaende({ sprache }: { sprache: Sprache }) {
  const s = sFuer(sprache);
  const tr = (key: string) => t(sprache, key);
  const B = BESCHRIFTUNG[sprache];
  const [versuche, setVersuche] = useState(0);
  const wurzel = useRef<HTMLDivElement>(null);
  const ungueltig = parseEuroBetrag("abc");
  const ungueltigText = ungueltig.ok ? null : ungueltig.error;

  // Sichtbarer Startfokus für den Tastatur-Rundlauf: erster Knopf der Fehlergrenze.
  useEffect(() => {
    const erstes = wurzel.current?.querySelector<HTMLElement>("button, a[href], summary, input, select, textarea");
    erstes?.focus({ preventScroll: true });
  }, []);

  return (
    <div ref={wurzel} className="testfehler" data-test-dialoge data-test-dialog="fehler" lang={sprache}>
      <h1 className="testfehler__titel" data-test-fehler-titel>
        {B.titel}
      </h1>

      <section className="testfehler__abschnitt" data-test-fehler="grenze" aria-label={B.grenze}>
        <h2 className="testfehler__abschnitt-titel">{B.grenze}</h2>
        <div className="testfehler__grenze">
          <ErrorPage error={new Error("Testfehler")} reset={() => setVersuche((n) => n + 1)} sprache={sprache} />
        </div>
        <p className="testfehler__stand" data-test-fehler-versuche>
          {B.versuche.replace("{n}", String(versuche))}
        </p>
      </section>

      <section className="testfehler__abschnitt" data-test-fehler="leer" aria-label={B.leer}>
        <h2 className="testfehler__abschnitt-titel">{B.leer}</h2>
        <Leer title={tr("ausgaben.leerTitel")} text={tr("ausgaben.leerText")} symbol="list" />
        <Leer title={tr("einkauf.leerTitel")} text={tr("einkauf.leerText")} symbol="list" />
        <Leer
          title={s("Nichts offen")}
          symbol="sun"
          action={<SekundaerKnopf href="/tag">{s("Dein Tag")}</SekundaerKnopf>}
        />
      </section>

      <section className="testfehler__abschnitt" data-test-fehler="meldungen" aria-label={B.meldungen}>
        <h2 className="testfehler__abschnitt-titel">{B.meldungen}</h2>
        <Fehler title={s("Sicherheitswort nicht angenommen.")} text={s("Das Sicherheitswort stimmt nicht.")} />
        <Fehler
          title={s("Das Einrichten hat nicht geklappt.")}
          text={s("Das Einrichten wurde abgebrochen. Der PIN bleibt gültig.")}
        />
        <div className="testfehler__liste" data-test-fehler="verbinden">
          {(
            [
              CONNECT_ERROR_TEXT.empty,
              CONNECT_ERROR_TEXT.incomplete,
              CONNECT_ERROR_TEXT.invalid,
              CONNECT_ERROR_TEXT.expired,
              CONNECT_ERROR_TEXT.offline,
            ] as const
          ).map((text) => (
            <p key={text} className="testfehler__meldung" role="alert">
              {s(text)}
            </p>
          ))}
        </div>
        <div className="testfehler__aktion">
          <PrimaerKnopf type="button" onClick={() => setVersuche((n) => n + 1)}>
            {s("Erneut versuchen")}
          </PrimaerKnopf>
        </div>
      </section>

      <section className="testfehler__abschnitt" data-test-fehler="betrag" aria-label={s("Ausgabenbetrag")}>
        <h2 className="testfehler__abschnitt-titel">{s("Ausgabenbetrag")}</h2>
        <div className="testfehler__betrag">
          <AusgabenBetrag
            art="einkauf"
            id="test-ungueltig"
            titel={B.betragUngueltig}
            cents={null}
            sprache={sprache}
            startFehler={ungueltigText}
          />
          <AusgabenBetrag
            art="einkauf"
            id="test-zugross"
            titel={B.betragZugross}
            cents={null}
            sprache={sprache}
            startFehler={BETRAG_ZU_GROSS}
          />
        </div>
      </section>

      <section className="testfehler__abschnitt" data-test-fehler="tv" aria-label={s("TV-Fehlergrenze")}>
        <h2 className="testfehler__abschnitt-titel">{s("TV-Fehlergrenze")}</h2>
        <div className="testfehler__tv">
          <div className="tv-shell">
            <TvError error={new Error("Testfehler")} reset={() => setVersuche((n) => n + 1)} sprache={sprache} />
          </div>
        </div>
      </section>
    </div>
  );
}
