"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import {
  armKlang,
  setSmStumm,
  smStumm,
  spieleSmTon,
  stoppeKlaenge,
} from "@/lib/schwarzmarkt/audio";
import {
  SM_PREIS_MAX,
  SM_PREIS_MIN,
  SM_PREIS_STUFE,
  SM_TRINK_CAP_PER_ROUND,
  type SmHandAktion,
  type SmHandSicht,
  type SmKoffer,
  type SmTipp,
} from "@/lib/schwarzmarkt/types";
import { formatiereGeld } from "@/lib/schwarzmarkt/umschlaege";
import { PatroneSymbol, SchlossSymbol } from "./SchwarzmarktSymbole";
import { useSchwarzmarktRoom } from "./useSchwarzmarktRoom";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import "./schwarzmarkt-handy.css";

function neueActionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // Rückfall unten.
  }
  return `a-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const PREISE = [10_000, 15_000, 20_000, 25_000, 30_000];

const KOFFER_TEXT: Record<SmKoffer, { titel: string; text: string }> = {
  GOLD: { titel: "Gold. 50.000 €", text: "Bringt 50.000 € – an wen der Koffer kommt." },
  NIETE: { titel: "Niete. 0 €", text: "Leer. Für niemanden etwas." },
  SCHARF: { titel: "Scharf. Ein Leben", text: "Kostet ein Leben – beim Ziel oder beim Geber." },
};

export default function SchwarzmarktHand({
  code,
  initial,
  meId,
  testDialog,
}: {
  code: string;
  initial: SmHandSicht;
  meId: string;
  /** W9 P3: Testauslöser (nur Prüfserver) – öffnet den Tresor. */
  testDialog?: string;
}) {
  const { state, setState, ended } = useSchwarzmarktRoom<SmHandSicht>(code, "play", initial);
  const sicht = state && state.code === code ? state : null;
  const smImpuls = useSpielImpuls("schwarzmarkt", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [busy, setBusy] = useState(false);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [jetzt, setJetzt] = useState(0);
  const [stumm, setStumm] = useState(false);
  const [tresor, setTresor] = useState(false);
  const tresorRef = useRef<HTMLDivElement>(null);
  const tresorZuRef = useRef<HTMLButtonElement>(null);
  const testGeoeffnet = useRef(false);
  const [preis, setPreis] = useState(15_000);
  const [tipp, setTipp] = useState<SmTipp | null>(null);
  const [einsatz, setEinsatz] = useState<number>(15_000);
  const [gebot, setGebot] = useState<number | null>(null);
  const [reduziert, setReduziert] = useState(false);
  const geberSignalRunde = useRef(0);
  const letzterReveal = useRef("");
  const letzterZuschlag = useRef("");
  const me = sicht?.me ?? null;

  // W9 P3: Testauslöser (nur Prüfserver) öffnet den Tresor in laufender Partie.
  useEffect(() => {
    if (testDialog !== "tresor" || testGeoeffnet.current) return;
    if (!sicht) return;
    testGeoeffnet.current = true;
    setTresor(true);
  }, [testDialog, sicht]);

  // W9 P3: Startfokus, Escape und Fokusfalle im Tresor.
  useFokusFalle(tresorRef, tresor);
  useEffect(() => {
    if (!tresor) return;
    tresorZuRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setTresor(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tresor]);

  useEffect(() => {
    setStumm(smStumm());
    const tick = () => setJetzt(Date.now());
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const setze = () => setReduziert(mq.matches);
    setze();
    mq.addEventListener?.("change", setze);
    return () => mq.removeEventListener?.("change", setze);
  }, []);

  // Blickschutz: Tresor schließt bei Phasenwechsel, Inhaltswechsel und wenn der Tab in den Hintergrund geht.
  // W9 P3: Der Testauslöser (?test_dialog=tresor, nur Prüfserver) hält den Tresor offen.
  useEffect(() => {
    if (testDialog === "tresor") return;
    setTresor(false);
  }, [testDialog, sicht?.phase, sicht?.runde, me?.kofferGeheim, me?.rolle, sicht?.geberId, sicht?.zielId]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "visible") setTresor(false);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Ton und Vibration nur am Handy, nur für eigene Signale.
  useEffect(() => {
    if (!me) return;
    if (me.kannZielWaehlen && sicht && geberSignalRunde.current !== sicht.runde) {
      geberSignalRunde.current = sicht.runde;
      spieleSmTon("geber_signal", { vibration: true });
    }
  }, [me, sicht]);

  useEffect(() => {
    if (!sicht || sicht.phase !== "KOFFER_REVEAL" || !sicht.reveal) return;
    const reveal = sicht.reveal;
    const key = `${sicht.runde}-${reveal.startAt}`;
    if (letzterReveal.current === key) return;
    letzterReveal.current = key;
    stoppeKlaenge();
    const start = reveal.startAt;
    const timers: number[] = [];
    const plane = (ms: number, fn: () => void) => {
      const rest = ms - (Date.now() - start);
      if (rest < -800) return;
      timers.push(window.setTimeout(fn, Math.max(0, rest)));
    };
    plane(2000, () => spieleSmTon("schloss_klick"));
    plane(2600, () => {
      if (reveal.koffer === "GOLD") spieleSmTon("gold_regen", { vibration: true });
      else if (reveal.koffer === "SCHARF") spieleSmTon("sub_bass_schuss", { vibration: true });
      else spieleSmTon("niete", { vibration: true });
    });
    plane(3400, () => {
      const posten = reveal.seitenwetten?.posten.find((p) => p.spielerId === meId);
      if (!posten) return;
      if (posten.richtig) spieleSmTon("wette_gewonnen", { vibration: true });
      else spieleSmTon("wette_verloren", { vibration: true });
    });
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [meId, sicht]);

  useEffect(() => {
    if (!sicht?.auktion?.ergebnis || !sicht.auktion.abgeschlossen) return;
    const e = sicht.auktion.ergebnis;
    const key = `${sicht.runde}-${sicht.auktion.umschlagId}`;
    if (letzterZuschlag.current === key) return;
    letzterZuschlag.current = key;
    if (e.gewinnerId === meId) {
      spieleSmTon("zuschlag", { vibration: true });
    } else if (e.gewinnerId) {
      spieleSmTon("auktions_hammer");
    }
  }, [meId, sicht]);

  // Gebot, Tipp und Preis bei neuer Runde/Auktion zurücksetzen.
  useEffect(() => {
    setGebot(null);
    setTipp(null);
  }, [sicht?.runde]);

  useEffect(() => {
    setGebot(null);
  }, [sicht?.auktion?.umschlagId]);

  const handleAction = useCallback(
    async (aktion: SmHandAktion) => {
      if (busy) return;
      setBusy(true);
      setHinweis(null);
      try {
        const res = await fetch(`/api/schwarzmarkt/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...aktion, actionId: neueActionId() }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; sicht?: SmHandSicht | null }
          | null;
        if (data?.sicht) setState(data.sicht);
        if (!res.ok || data?.ok === false) setHinweis(data?.error ?? "Das ging gerade nicht.");
      } catch {
        setHinweis("Keine Verbindung zum Server.");
      } finally {
        setBusy(false);
      }
    },
    [busy, code, setState],
  );

  const tonUmschalten = useCallback(() => {
    armKlang();
    const neu = !stumm;
    setStumm(neu);
    setSmStumm(neu);
  }, [stumm]);

  const restMs = useMemo(() => {
    if (!sicht || sicht.phaseEndetAt <= 0) return 0;
    const basis = jetzt || sicht.now;
    return Math.max(0, sicht.phaseEndetAt - basis);
  }, [jetzt, sicht]);

  if (!sicht || !me) {
    return (
      <main className="smh" data-sm-hand="1" data-sm-ende>
        <div className="smh__ende">
          <p className="smh__kicker">SCHWARZMARKT</p>
          <h1 className="smh__titel">{ended ? "Runde beendet." : "Wird geladen …"}</h1>
          <p className="smh__text">{ended ? "Der TV zeigt den nächsten Code." : ""}</p>
        </div>
      </main>
    );
  }

  const status = sicht.status;
  const phase = sicht.phase;
  const geber = sicht.spieler.find((s) => s.id === sicht.geberId);
  const ziel = sicht.spieler.find((s) => s.id === sicht.zielId);
  const angebot = sicht.angebot;
  const reveal = sicht.reveal;
  const auktion = sicht.auktion;
  const maxPatronen = Math.max(3, me.leben);
  const trink = sicht.settings.edition === "TRINK";
  const pad = (n: number) => String(n).padStart(2, "0");
  const restSek = Math.ceil(restMs / 1000);

  const preisClamped = Math.min(SM_PREIS_MAX, Math.max(SM_PREIS_MIN, Math.round(preis / SM_PREIS_STUFE) * SM_PREIS_STUFE));

  const rollenText = me.ausgeschieden
    ? "Wett-Jury"
    : me.rolle === "GEBER"
      ? "Geber"
      : me.rolle === "ZIEL"
        ? "Ziel"
        : me.rolle === "WETT"
          ? "Seitenwette"
          : "";

  // --------------------------------------------------------------- Tresor
  const tresorInhalt = me.kofferGeheim ? (
    <>
      <p className="smh__tresorkicker">Koffer-Inhalt · geheim</p>
      <p className="smh__tresorinhalt" data-sm-koffer-geheim={me.kofferGeheim}>
        {KOFFER_TEXT[me.kofferGeheim].titel}
      </p>
      <p className="smh__tresortext">{KOFFER_TEXT[me.kofferGeheim].text}</p>
    </>
  ) : (
    <>
      <p className="smh__tresorkicker">Tresor</p>
      <p className="smh__tresorinhalt" data-sm-tresor-gesperrt>
        {phase === "KOFFER_REVEAL" || phase === "AUCTION_ROUND" ? "Offen." : "Gesperrt."}
      </p>
      <p className="smh__tresortext">
        {phase === "KOFFER_REVEAL"
          ? "Der Koffer ist geöffnet. Der Inhalt steht am TV."
          : phase === "AUCTION_ROUND"
            ? "Der Schwarze Umschlag liegt offen am TV."
            : "Nur der Geber sieht den Koffer-Inhalt."}
      </p>
    </>
  );

  // --------------------------------------------------------------- Mitte
  let mitte: React.ReactNode = null;
  let fussLabel = "Tresor halten";

  if (status === "LOBBY") {
    fussLabel = "";
    mitte = (
      <div className="smh__block">
        <p className="smh__kicker">Lobby</p>
        <h2 className="smh__titel">Bereit.</h2>
        <p className="smh__text">
          {sicht.spieler.length} von 8 am Tisch. Der TV startet ab 3 Spielern.
        </p>
        <p className="smh__text smh__text--leise">
          {sicht.settings.laenge === "BLITZ" ? "Blitz: 8 Runden, 75.000 €, 2 Leben." : "Standard: bis einer lebt, höchstens 15 Runden."}
          {trink ? " Trink-Edition." : ""}
        </p>
      </div>
    );
  } else if (phase === "GAME_OVER" && sicht.spielEnde) {
    fussLabel = "";
    const ende = sicht.spielEnde;
    mitte = (
      <div className="smh__block">
        <p className="smh__kicker">Spiel beendet</p>
        <h2 className="smh__titel" data-sm-hand-titel>
          {me.istGewinner ? "Sieg!" : me.platz ? `Platz ${me.platz}.` : "Vorbei."}
        </h2>
        <p className="smh__text">{ende.gewinnerName} gewinnt.</p>
        <p className="smh__text smh__text--leise">
          {ende.grund === "LETZTER" ? "Letzter Lebender." : "Höchste Summe nach dem Rundenlimit."}
        </p>
        {me.awards.length > 0 ? (
          <ul className="smh__awards">
            {me.awards.map((a) => (
              <li key={a.id}>
                <span className="smh__awardtitel">{a.titel}</span> {a.text}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="smh__abend" data-sm-abend data-sm-abend-partie={sicht.abend.partie}>
          <p className="smh__kicker">Abendwertung</p>
          <ul className="smh__abendliste">
            {sicht.abend.spieler.map((s) => (
              <li key={s.spielerId} data-sm-abend-spieler={s.spielerId}>
                <span className="smh__abendname">{s.name}</span>
                <span className="smh__abendwerte">
                  Verdient +{formatiereGeld(s.verdient)} · Ausgegeben −{formatiereGeld(s.ausgegeben)} · Netto{" "}
                  {s.netto < 0 ? "−" : "+"}
                  {formatiereGeld(Math.abs(s.netto))}
                </span>
              </li>
            ))}
          </ul>
          {sicht.abend.besterHandel ? (
            <p className="smh__text smh__text--leise" data-sm-abend-handel>
              Bester Handel: {sicht.abend.besterHandel.name}, +{formatiereGeld(sicht.abend.besterHandel.betrag)} (
              {sicht.abend.besterHandel.text})
            </p>
          ) : null}
        </div>
        <p className="smh__text smh__text--leise">Nochmal startet der TV.</p>
      </div>
    );
  } else if (phase === "KOFFER_INSIGHT") {
    if (me.kannZielWaehlen) {
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Du bist Geber</p>
          <h2 className="smh__titel">Koffer prüfen. Ziel wählen.</h2>
          <p className="smh__text">
            Halte unten den Tresor gedrückt für den Inhalt. Schiebe den Koffer dann zu einem Ziel.
          </p>
          <div className="smh__liste" role="group" aria-label="Ziel wählen">
            {me.zielOptionen.map((z) => (
              <button
                key={z.id}
                type="button"
                className="smh__ziel"
                disabled={busy}
                data-sm-ziel={z.id}
                onClick={() => void handleAction({ type: "WAEHLE_ZIEL", zielId: z.id })}
              >
                <span className="smh__zielname">{z.name}</span>
                <span className="smh__zielmeta">
                  {z.leben} {z.leben === 1 ? "Leben" : "Leben"} · {formatiereGeld(z.geld)}
                </span>
              </button>
            ))}
          </div>
        </div>
      );
    } else {
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Koffer-Insight</p>
          <h2 className="smh__titel">{geber?.name ?? "Der Geber"} prüft den Koffer.</h2>
          <p className="smh__text">Warte, bis der Geber ein Ziel wählt.</p>
          <p className="smh__text smh__text--leise">Der Inhalt bleibt bis zur Öffnung geheim.</p>
        </div>
      );
    }
  } else if (phase === "OFFER_DECISION" && !reveal && angebot) {
    if (me.kannZielEntscheiden) {
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Du bist Ziel · Preis {formatiereGeld(preisClamped)}</p>
          <h2 className="smh__titel">Annehmen oder zurückschieben?</h2>
          <p className="smh__text">Zurückschieben verlangt einen Preis vom Geber.</p>
          <div className="smh__preise" role="group" aria-label="Preis wählen">
            {PREISE.map((p) => (
              <button
                key={p}
                type="button"
                className={`smh__preis${preisClamped === p ? " is-aktiv" : ""}`}
                aria-pressed={preisClamped === p}
                disabled={busy}
                data-sm-preis={p}
                onClick={() => setPreis(p)}
              >
                {p / 1000}.000
              </button>
            ))}
          </div>
          <div className="smh__aktionen">
            <button
              type="button"
              className="smh__btn smh__btn--gold"
              disabled={busy}
              data-sm-annehmen
              onClick={() => void handleAction({ type: "ZIEL_ANNEHMEN" })}
            >
              Annehmen
            </button>
            <button
              type="button"
              className="smh__btn"
              disabled={busy}
              data-sm-zurueckschieben
              onClick={() => void handleAction({ type: "ZIEL_ZURUECKSCHIEBEN", preis: preisClamped })}
            >
              Zurückschieben · {formatiereGeld(preisClamped)}
            </button>
          </div>
        </div>
      );
    } else if (me.kannGeberEntscheiden) {
      const preisJetzt = angebot.preis ?? 0;
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Zurückgeschoben</p>
          <h2 className="smh__titel">{ziel?.name ?? "Das Ziel"} verlangt {formatiereGeld(preisJetzt)}.</h2>
          <p className="smh__text">Zahlst du aus eigener Tasche, wird der Koffer ohne Schaden vernichtet.</p>
          <div className="smh__aktionen">
            <button
              type="button"
              className="smh__btn smh__btn--gold"
              disabled={busy || me.geld < preisJetzt}
              data-sm-geber-annehmen
              onClick={() => void handleAction({ type: "GEBER_ANNEHMEN" })}
            >
              Selbst annehmen
            </button>
            <button
              type="button"
              className="smh__btn"
              disabled={busy || me.geld <= 0}
              data-sm-geber-zahlen
              onClick={() => void handleAction({ type: "GEBER_ZAHLEN" })}
            >
              {me.geld < preisJetzt ? `Zahlen · nur ${formatiereGeld(me.geld)} da` : `Zahlen · ${formatiereGeld(preisJetzt)}`}
            </button>
          </div>
        </div>
      );
    } else if (me.kannWetten) {
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Seitenwette · geheim</p>
          <h2 className="smh__titel">Wahrheit oder Bluff?</h2>
          <p className="smh__text">Wahrheit: Der Koffer trifft das Ziel. Bluff: Er wird abgewehrt.</p>
          <div className="smh__zweier" role="group" aria-label="Tipp">
            <button
              type="button"
              className={`smh__wahl${tipp === "WAHRHEIT" ? " is-aktiv" : ""}`}
              aria-pressed={tipp === "WAHRHEIT"}
              disabled={busy}
              data-sm-tipp="WAHRHEIT"
              onClick={() => setTipp("WAHRHEIT")}
            >
              Wahrheit
            </button>
            <button
              type="button"
              className={`smh__wahl${tipp === "BLUFF" ? " is-aktiv" : ""}`}
              aria-pressed={tipp === "BLUFF"}
              disabled={busy}
              data-sm-tipp="BLUFF"
              onClick={() => setTipp("BLUFF")}
            >
              Bluff
            </button>
          </div>
          <div className="smh__dreier" role="group" aria-label="Einsatz">
            {me.einsaetze.map((e) => (
              <button
                key={e}
                type="button"
                className={`smh__wahl${einsatz === e ? " is-aktiv" : ""}`}
                aria-pressed={einsatz === e}
                disabled={busy || e > me.geld}
                data-sm-einsatz={e}
                onClick={() => setEinsatz(e)}
              >
                {formatiereGeld(e)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="smh__btn smh__btn--gold smh__btn--breit"
            disabled={busy || !tipp || einsatz > me.geld}
            data-sm-wette-setzen
            onClick={() => tipp && void handleAction({ type: "SEITENWETTE", tipp, einsatz })}
          >
            {tipp ? `Wette setzen · ${formatiereGeld(einsatz)}` : "Erst Wahrheit oder Bluff wählen"}
          </button>
        </div>
      );
    } else {
      let titel = "Warte auf die Auflösung.";
      let text = "Die Seitenwette läuft schon.";
      if (me.meinTipp) {
        titel = `Deine Wette steht: ${me.meinTipp === "WAHRHEIT" ? "Wahrheit" : "Bluff"} · ${formatiereGeld(me.meinEinsatz ?? 0)}.`;
        text = "Geheim bis zur Öffnung. Warte auf die Auflösung.";
      } else if (me.rolle === "ZIEL") {
        titel = angebot.zielEntscheidung === "ZURUECKSCHIEBEN" ? "Zurückgeschoben." : "Angenommen.";
        text = angebot.zielEntscheidung === "ZURUECKSCHIEBEN" ? "Der Geber entscheidet." : "Der Koffer bleibt bei dir.";
      } else if (me.rolle === "GEBER") {
        titel =
          angebot.zielEntscheidung === null
            ? `${ziel?.name ?? "Das Ziel"} entscheidet.`
            : angebot.zielEntscheidung === "ANNEHMEN"
              ? `${ziel?.name ?? "Das Ziel"} nimmt an.`
              : `${ziel?.name ?? "Das Ziel"} schiebt zurück: ${formatiereGeld(angebot.preis ?? 0)}.`;
        text = "Warte auf die Öffnung.";
      } else if (me.geld < 5_000) {
        titel = "Kontostand zu klein für eine Wette.";
        text = "Warte auf die Auflösung.";
      }
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Seitenwette</p>
          <h2 className="smh__titel">{titel}</h2>
          <p className="smh__text">{text}</p>
          {me.schlucke.runde > 0 && trink ? (
            <p className="smh__text smh__text--leise">Schlucke in dieser Runde: {me.schlucke.runde}.</p>
          ) : null}
        </div>
      );
    }
  } else if (phase === "KOFFER_REVEAL" && reveal) {
    const t = Math.max(0, (jetzt || sicht.now) - reveal.startAt);
    const meinPosten = reveal.seitenwetten?.posten.find((p) => p.spielerId === meId) ?? null;
    mitte = (
      <div className="smh__block">
        <p className="smh__kicker">Öffnung</p>
        <h2 className="smh__titel" data-sm-hand-wirkung>
          {t < 2000 ? "Stille." : reveal.wirkungText}
        </h2>
        {t >= 2600 && reveal.opferName ? (
          <p className="smh__text">Beim Koffer: {reveal.opferName}.</p>
        ) : null}
        {t >= 3400 && meinPosten ? (
          <p className={`smh__ergebnis${meinPosten.richtig ? " is-plus" : " is-minus"}`} data-sm-wett-ergebnis={meinPosten.spielerId}>
            {meinPosten.richtig ? "Wette gewonnen" : "Wette verloren"}: {meinPosten.delta >= 0 ? "+" : "−"}
            {formatiereGeld(Math.abs(meinPosten.delta))}
          </p>
        ) : null}
        {t >= 3400 && meinPosten && meinPosten.schlucke > 0 ? (
          <p className="smh__text smh__text--leise">
            Dazu {meinPosten.schlucke} Schlucke{meinPosten.gedeckelt > 0 ? ` (${meinPosten.gedeckelt} gedeckelt)` : ""}.
          </p>
        ) : null}
      </div>
    );
  } else if (phase === "AUCTION_ROUND" && auktion) {
    const ergebnis = auktion.ergebnis;
    const min = me.gebotMin;
    const max = me.gebotMax;
    const basis = me.meinGebot ?? Math.min(min, max);
    const gebotJetzt = Math.min(max, Math.max(min, Math.round((gebot ?? basis) / me.gebotStufe) * me.gebotStufe));
    if (!auktion.abgeschlossen) {
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Schwarzer Umschlag · Auktion</p>
          <h2 className="smh__titel">{auktion.titel}</h2>
          <p className="smh__text">{auktion.text}</p>
          {me.kannBieten ? (
            <>
              <div className="smh__gebot" aria-live="polite">
                <span className="smh__gebotlabel">Dein Gebot</span>
                <span className="smh__gebotwert" data-sm-gebot-wert>
                  {formatiereGeld(gebotJetzt)}
                </span>
              </div>
              <div className="smh__gebotzeile">
                <button
                  type="button"
                  className="smh__wahl"
                  disabled={busy || gebotJetzt <= min}
                  data-sm-gebot-minus
                  onClick={() => setGebot(Math.max(min, gebotJetzt - me.gebotStufe))}
                >
                  − {me.gebotStufe / 1000}.000
                </button>
                <button
                  type="button"
                  className="smh__wahl"
                  disabled={busy || gebotJetzt >= max}
                  data-sm-gebot-plus
                  onClick={() => setGebot(Math.min(max, gebotJetzt + me.gebotStufe))}
                >
                  + {me.gebotStufe / 1000}.000
                </button>
              </div>
              <button
                type="button"
                className="smh__btn smh__btn--gold smh__btn--breit"
                disabled={busy}
                data-sm-bieten
                onClick={() => void handleAction({ type: "GEBOT", betrag: gebotJetzt })}
              >
                {me.meinGebot !== null ? `Gebot erhöhen auf ${formatiereGeld(gebotJetzt)}` : `Bieten · ${formatiereGeld(gebotJetzt)}`}
              </button>
              <p className="smh__text smh__text--leise">Geheim bis zum Zuschlag. Höchstbietender zahlt.</p>
            </>
          ) : (
            <>
              <p className="smh__text">
                {me.meinGebot !== null ? `Dein Gebot steht: ${formatiereGeld(me.meinGebot)}.` : "Du kannst nicht bieten."}
              </p>
              <p className="smh__text smh__text--leise">Geheim bis zum Zuschlag.</p>
            </>
          )}
        </div>
      );
    } else {
      let titel = "Kein Gebot.";
      let text = "Der Umschlag wandert zurück.";
      if (ergebnis?.gewinnerId) {
        titel =
          ergebnis.gewinnerId === meId
            ? `Zuschlag! Du zahlst ${formatiereGeld(ergebnis.betrag)}.`
            : `Zuschlag: ${ergebnis.gewinnerName} · ${formatiereGeld(ergebnis.betrag)}.`;
        text = `${auktion.titel}: ${ergebnis.text}`;
      }
      mitte = (
        <div className="smh__block">
          <p className="smh__kicker">Auktion · Zuschlag</p>
          <h2 className="smh__titel" data-sm-auktion-hand-ergebnis>
            {titel}
          </h2>
          <p className="smh__text">{text}</p>
        </div>
      );
    }
  } else if (phase === "ROUND_END") {
    mitte = (
      <div className="smh__block">
        <p className="smh__kicker">Rundenende</p>
        <h2 className="smh__titel">Runde {sicht.runde} vorbei.</h2>
        <p className="smh__text">Gleich geht es weiter.</p>
        {me.ausgeschieden ? (
          <p className="smh__text smh__text--leise">Du bist als Wett-Jury weiter dabei.</p>
        ) : null}
      </div>
    );
  } else {
    mitte = (
      <div className="smh__block">
        <p className="smh__kicker">SCHWARZMARKT</p>
        <h2 className="smh__titel">Bereit.</h2>
      </div>
    );
  }

  const fussAktiv = status === "RUNNING" && phase !== "GAME_OVER" && fussLabel !== "";

  return (
    <main
      className="smh"
      data-sm-hand="1"
      data-test-dialog={testDialog ?? "keiner"}
      data-sm-status={status}
      data-sm-phase={phase ?? ""}
      data-sm-runde={sicht.runde}
      data-sm-me={meId}
      data-sm-code={code}
    >
      <header className="smh__kopf">
        <div className="smh__kopfoben">
          <span className="smh__avatar" aria-hidden="true">
            {(me.name.trim().slice(0, 1) || "?").toUpperCase()}
          </span>
          <div className="smh__wer">
            <p className="smh__name">{me.name}</p>
            <p className="smh__rolle">
              {rollenText ? `${rollenText} · ` : ""}
              {status === "LOBBY"
                ? "Lobby"
                : status === "RUNNING" && phase
                  ? `Runde ${sicht.runde}`
                  : "Ende"}
              {restMs > 0 && restMs <= 10_000 && status === "RUNNING" ? ` · ${restSek} s` : ""}
            </p>
          </div>
          <button
            type="button"
            className="smh__ton"
            onClick={tonUmschalten}
            aria-pressed={!stumm}
            aria-label={stumm ? "Ton aus, Ton einschalten" : "Ton an, Ton ausschalten"}
            data-sm-ton
            data-stumm={stumm ? "1" : "0"}
          >
            {stumm ? "Ton aus" : "Ton an"}
          </button>
        </div>
        <div className="smh__kopfwerte">
          <p className="smh__geld" data-sm-geld={meId} data-geld={me.geld}>
            {formatiereGeld(me.geld)}
          </p>
          <p className="smh__leben">
            <span className="smh__patronen" role="img" aria-label={`${me.leben} Leben`} data-sm-leben={me.leben}>
              {Array.from({ length: maxPatronen }, (_, i) => (
                <PatroneSymbol key={i} size={20} an={i < me.leben} />
              ))}
            </span>
            {trink ? (
              <span className="smh__schluck" data-sm-schlucke={me.schlucke.gesamt}>
                {me.schlucke.gesamt} Schlucke{me.schlucke.runde > 0 ? ` · Runde ${me.schlucke.runde}/${SM_TRINK_CAP_PER_ROUND}` : ""}
              </span>
            ) : null}
          </p>
        </div>
      </header>

      <section className="smh__mitte" aria-live="polite">
        {mitte}
        {hinweis ? (
          <p className="smh__hinweis" role="alert">
            {hinweis}
          </p>
        ) : null}
      </section>

      {fussAktiv ? (
        <footer className={`smh__fuss${reduziert ? " is-ruhig" : ""}`}>
          <button
            type="button"
            className={`smh__tresorbtn${tresor ? " is-offen" : ""}`}
            data-sm-tresor-halten
            aria-pressed={tresor}
            onPointerDown={(e) => {
              armKlang();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ältere Browser ohne Capture: Zeigerereignisse reichen.
              }
              setTresor(true);
            }}
            onPointerUp={() => setTresor(false)}
            onPointerCancel={() => setTresor(false)}
            onLostPointerCapture={() => setTresor(false)}
            onBlur={() => setTresor(false)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setTresor(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setTresor(false);
              }
            }}
          >
            <SchlossSymbol size={24} />
            <span>{tresor ? "Loslassen schließt" : fussLabel}</span>
          </button>
        </footer>
      ) : null}

      {tresor && (fussAktiv || testDialog === "tresor") ? (
        <div
          ref={tresorRef}
          className="smh__tresor"
          role="dialog"
          aria-modal="true"
          aria-label="Geheimer Tresor"
          data-sm-tresor
          data-test-dialog={testDialog === "tresor" ? "tresor" : undefined}
        >
          <div className="smh__tresorkarte">
            {tresorInhalt}
            <button
              ref={tresorZuRef}
              type="button"
              className="smh__tresorzu"
              data-sm-tresor-close
              onClick={() => setTresor(false)}
            >
              Schließen
            </button>
          </div>
        </div>
      ) : null}
      <SpielBuehne
        spiel="schwarzmarkt"
        handy
        zustand={status === "ENDE" ? "SIEG_FREUDE" : ["AUKTION", "AUKTION_GEBER", "AUKTION_ZUSCHLAG", "ANGEBOT", "GEBER_WAHL", "ZIEL_WAHL"].includes(String(phase)) ? "AKTION" : status === "LOBBY" ? "IDLE" : "AKTIV_BEREIT"}
        impuls={smImpuls}
        sieg={status === "ENDE"}
      />
    </main>
  );
}
