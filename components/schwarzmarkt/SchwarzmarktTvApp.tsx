"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import { useTvKeyartBack } from "@/components/tv/TvKeyart";
import type { LobbyView } from "@/lib/lobby/kinds";
import { armKlang, setSmStumm, smStumm, spieleSmTon, stoppeKlaenge } from "@/lib/schwarzmarkt/audio";
import {
  SM_MAX_PLAYERS,
  SM_MIN_PLAYERS,
  SM_REGELN,
  type SmEdition,
  type SmLaenge,
  type SmPhase,
  type SmSpielerOeffentlich,
  type SmTvAktion,
  type SmTvSicht,
} from "@/lib/schwarzmarkt/types";
import { heroBild } from "@/lib/bild/hero";
import { formatiereGeld } from "@/lib/schwarzmarkt/umschlaege";
import SchwarzmarktBuehne from "./SchwarzmarktBuehne";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import {
  HammerSymbol,
  KofferSymbol,
  PatroneSymbol,
  SchlossSymbol,
  UmschlagSymbol,
} from "./SchwarzmarktSymbole";
import { useSchwarzmarktRoom } from "./useSchwarzmarktRoom";
import "./schwarzmarkt-tv.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const PHASE_LABEL: Record<SmPhase, string> = {
  KOFFER_INSIGHT: "Koffer-Insight",
  OFFER_DECISION: "Entscheidung",
  SIDE_BET_WINDOW: "Seitenwetten",
  KOFFER_REVEAL: "Öffnung",
  AUCTION_ROUND: "Auktion",
  ROUND_END: "Rundenende",
  GAME_OVER: "Ende",
};

function restText(ms: number): string {
  return `${Math.max(0, Math.ceil(ms / 1000))} s`;
}

function initial(name: string): string {
  return (name.trim().slice(0, 1) || "?").toUpperCase();
}


function SmMotiv({ pfad, lcp = false, klasse = "" }: { pfad: string; lcp?: boolean; klasse?: string }) {
  const bild = heroBild(pfad);
  return (
    <div className={`smtv__bg smtv__bg--motiv ${klasse}`.trim()} aria-hidden="true" data-sm-motiv={pfad}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="smtv__bgimg"
        src={bild.src}
        srcSet={bild.srcSet}
        sizes="100vw"
        width={bild.width}
        height={bild.height}
        alt=""
        loading={lcp ? "eager" : "lazy"}
        fetchPriority={lcp ? "high" : "low"}
        decoding="async"
      />
    </div>
  );
}

export default function SchwarzmarktTvApp({ initialLobby }: { initialLobby: LobbyView | null }) {
  const s = sFuer(useSprache());
  const rootRef = useRef<HTMLElement | null>(null);
  useTvFocus(rootRef);
  const zurueck = useTvKeyartBack();

  const [lobbyCode, setLobbyCode] = useState(initialLobby?.code ?? "");
  const { state, setState, ended, setEnded } = useSchwarzmarktRoom<SmTvSicht>(
    lobbyCode,
    "tv",
    initialLobby?.schwarzmarkt ?? null,
  );
  const sicht = state && state.code === lobbyCode ? state : null;
  const smImpuls = useSpielImpuls("schwarzmarkt", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [abendOffen, setAbendOffen] = useState(false);
  const endePartie = sicht?.status === "ENDE" && sicht.phase === "GAME_OVER" ? sicht.abend.partie : 0;

  // Die Abendwertung öffnet sich einmal pro Partie am Spielende.
  useEffect(() => {
    if (endePartie > 0) setAbendOffen(true);
    else setAbendOffen(false);
  }, [endePartie]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jetzt, setJetzt] = useState(0);
  const [origin, setOrigin] = useState("https://hausnsu.de");
  const [stumm, setStumm] = useState(false);
  const [reduziert, setReduziert] = useState(false);
  const letzterEreignisNr = useRef(0);
  const letzterReveal = useRef("");
  const letzterTakt = useRef("");

  useEffect(() => {
    setStumm(smStumm());
    const tick = () => setJetzt(Date.now());
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin || "https://hausnsu.de");
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const setze = () => setReduziert(mq.matches);
    setze();
    mq.addEventListener?.("change", setze);
    return () => mq.removeEventListener?.("change", setze);
  }, []);

  // Erste echte Geste entsperrt den Ton.
  useEffect(() => {
    const arm = () => armKlang();
    window.addEventListener("pointerdown", arm, { once: true });
    window.addEventListener("keydown", arm, { once: true });
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, []);

  // Der Ruhebildschirm bleibt ruhig, solange eine Partie läuft.
  useEffect(() => {
    window.dispatchEvent(new Event("tv-activity"));
  }, [sicht?.revision]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape" || event.key === "Backspace") {
        const el = event.target as HTMLElement | null;
        if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
        event.preventDefault();
        zurueck();
        return;
      }
      if (event.key !== "OK") return;
      const active = document.activeElement as HTMLElement | null;
      if (active && rootRef.current?.contains(active) && (active.tagName === "BUTTON" || active.tagName === "A")) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [zurueck]);

  const tvAction = useCallback(
    async (aktion: SmTvAktion) => {
      if (!lobbyCode || busy) return;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/schwarzmarkt/${lobbyCode}/action/tv`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(aktion),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; sicht?: SmTvSicht | null }
          | null;
        if (data?.sicht) setState(data.sicht);
        if (!res.ok || data?.ok === false) setError(data?.error ?? s("Das hat nicht geklappt."));
      } catch {
        setError(s("Der Fernseher erreicht den Server gerade nicht."));
      } finally {
        setBusy(false);
      }
    },
    [busy, lobbyCode, setState],
  );

  const neueRunde = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/schwarzmarkt/new", { method: "POST" });
      const data = (await res.json().catch(() => null)) as { code?: string; error?: string } | null;
      if (!res.ok || !data?.code) {
        setError(data?.error ?? s("Neue Runde nicht möglich."));
        return;
      }
      setEnded(false);
      setState(null);
      setLobbyCode(data.code);
    } catch {
      setError(s("Der Fernseher erreicht den Server gerade nicht."));
    } finally {
      setBusy(false);
    }
  }, [busy, setEnded, setState]);

  const lobbySchliessen = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close", code: lobbyCode }),
      });
      setState(null);
      setEnded(true);
    } catch {
      setError(s("Der Fernseher erreicht den Server gerade nicht."));
    } finally {
      setBusy(false);
    }
  }, [busy, lobbyCode, setEnded, setState]);

  const tonUmschalten = useCallback(() => {
    armKlang();
    const neu = !stumm;
    setStumm(neu);
    setSmStumm(neu);
  }, [stumm]);

  const jetztMs = jetzt || sicht?.now || Date.now();
  const restMs = useMemo(() => {
    if (!sicht || sicht.phaseEndetAt <= 0) return 0;
    return Math.max(0, sicht.phaseEndetAt - jetztMs);
  }, [jetztMs, sicht]);

  // Ereignisse → Ton (TV vibriert nie).
  useEffect(() => {
    if (!sicht) return;
    const neu = sicht.ereignisse.filter((e) => e.nr > letzterEreignisNr.current);
    if (neu.length === 0) return;
    letzterEreignisNr.current = Math.max(...neu.map((e) => e.nr));
    for (const e of neu) {
      if (e.art === "ZIEL_GEWAEHLT") spieleSmTon("koffer_aufschlag");
      else if (e.art === "REVEAL_START") stoppeKlaenge();
      else if (e.art === "AUKTION_START") spieleSmTon("auktions_hammer");
      else if (e.art === "AUKTION_ZUSCHLAG") spieleSmTon("auktions_hammer");
    }
  }, [sicht]);

  // Feste Zeitachse für KOFFER_REVEAL: Schloss-Klick bei 2000 ms, Effekt bei 2600 ms, Wetten bei 3400 ms.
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
      if (reveal.koffer === "GOLD") spieleSmTon("gold_regen");
      else if (reveal.koffer === "SCHARF") spieleSmTon("sub_bass_schuss");
      else spieleSmTon("niete");
    });
    plane(3400, () => {
      if (reveal.seitenwetten && reveal.seitenwetten.posten.length > 0) spieleSmTon("wette_gewonnen", { leiser: 0.7 });
    });
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [sicht]);

  // Tick in den letzten 5 Sekunden eines Fensters.
  useEffect(() => {
    if (!sicht || sicht.status !== "RUNNING" || sicht.phaseEndetAt <= 0) return;
    if (restMs <= 0 || restMs > 5_000) return;
    const sekunde = Math.ceil(restMs / 1000);
    const key = `${sicht.runde}-${sicht.phase}-${sicht.phaseEndetAt}-${sekunde}`;
    if (letzterTakt.current === key) return;
    letzterTakt.current = key;
    spieleSmTon("tick");
  }, [restMs, sicht]);

  const kopfteil = (
    <button
      type="button"
      className="smtv__ton"
      onClick={tonUmschalten}
      aria-pressed={!stumm}
      data-sm-ton
      data-stumm={stumm ? "1" : "0"}
    >
      {s(stumm ? "Ton aus" : "Ton an")}
    </button>
  );

  if (!lobbyCode) {
    return (
      <main className="smtv" ref={rootRef} aria-label={s("Schwarzmarkt")}>
        <div className="smtv__bg" aria-hidden="true" />
        <div className="smtv__warte">
          <p className="smtv__kicker">{s("HAUSBOARD · SCHWARZMARKT")}</p>
          <h1 className="smtv__wartetitel">{s("Schwarzmarkt")}</h1>
          <p className="smtv__wartetext">{s("Die Lobby wird geöffnet.")}</p>
          <button type="button" className="smtv__btn smtv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
            {s("Neue Runde")}
          </button>
        </div>
      </main>
    );
  }

  if (!sicht) {
    return (
      <main className="smtv" ref={rootRef} aria-label={s("Schwarzmarkt")}>
        <div className="smtv__bg" aria-hidden="true" />
        {ended ? (
          <div className="smtv__warte" data-sm-ende>
            <p className="smtv__kicker">{s("HAUSBOARD · SCHWARZMARKT")}</p>
            <h1 className="smtv__wartetitel">{s("Runde beendet")}</h1>
            <p className="smtv__wartetext">{s("Der Code gilt nicht mehr.")}</p>
            <div className="smtv__warteaktionen">
              <button type="button" className="smtv__btn smtv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
                {s("Neue Runde")}
              </button>
              <Link href="/tv/spiele" className="smtv__btn">
                {s("TV-Spiele")}
              </Link>
            </div>
            {error ? (
              <p className="smtv__fehler" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="smtv__warte">
            <p className="smtv__kicker">{s("HAUSBOARD · SCHWARZMARKT")}</p>
            <h1 className="smtv__wartetitel">{s("Schwarzmarkt")}</h1>
            <p className="smtv__wartetext">{s("Die Runde wird geladen.")}</p>
          </div>
        )}
      </main>
    );
  }

  // ------------------------------------------------------------------ LOBBY
  if (sicht.status === "LOBBY") {
    const settings = sicht.settings;
    const spieler = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);
    const frei = Math.max(0, SM_MAX_PLAYERS - spieler.length);
    const startBereit = spieler.length >= SM_MIN_PLAYERS && spieler.length <= SM_MAX_PLAYERS;
    const qrText = `${origin}/verbinden?code=${lobbyCode}`;
    const regeln = SM_REGELN[settings.laenge];
    const setze = (laenge: SmLaenge, edition: SmEdition) => {
      if (laenge === settings.laenge && edition === settings.edition) return;
      void tvAction({ type: "SET_SETTINGS", laenge, edition });
    };
    const regelText = `${formatiereGeld(regeln.startgeld)} · ${s("{n} Leben", { n: regeln.leben })} · ${
      settings.laenge === "BLITZ" ? s("{n} Runden", { n: regeln.maxRunden }) : s("bis einer lebt, höchstens {n} Runden", { n: regeln.maxRunden })
    }${settings.edition === "TRINK" ? s(" · Trink-Edition") : ""}`;
    return (
      <main className="smtv" ref={rootRef} aria-label={s("Schwarzmarkt Lobby")} data-sm-status="LOBBY">
        <SmMotiv pfad="/kulissen/schwarzmarkt/schwarzmarkt-menue.jpg" lcp klasse="is-menue" />
        <div className="smtv__lobby">
          <section className="smtv__lobbylinks">
            <p className="smtv__kicker">{s("HAUSBOARD · SCHWARZMARKT")}</p>
            <h1 className="smtv__titelgross">{s("SCHWARZMARKT")}</h1>
            <span className="smtv__strich" aria-hidden="true" />
            <p className="smtv__claim">{s("Ein Koffer. Drei Leben. Jeder Bluff hat einen Preis.")}</p>

            <div className="smtv__codepanel">
              <div>
                <p className="smtv__codelabel">{s("Runden-Code")}</p>
                <p className="smtv__code" data-sm-code>
                  {lobbyCode}
                </p>
                <p className="smtv__codeurl">{s("Auf hausnsu.de/verbinden eingeben")}</p>
              </div>
              <div className="smtv__qr">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/qr?text=${encodeURIComponent(qrText)}`} alt={s("QR-Code zu {x}", { x: qrText })} />
              </div>
            </div>
          </section>

          <section className="smtv__lobbyrechts">
            <div className="smtv__spielerbox">
              <div className="smtv__boxkopf">
                <h2>{s("Spieler")}</h2>
                <p>
                  {s("{n} von {m} · ab {k}", { n: spieler.length, m: SM_MAX_PLAYERS, k: SM_MIN_PLAYERS })}
                </p>
              </div>
              <div className="smtv__sitze">
                {spieler.map((s) => (
                  <div key={s.id} className="smtv__sitz is-voll" data-sm-spieler={s.id}>
                    <span className="smtv__sitzzeichen">{initial(s.name)}</span>
                    <span className="smtv__sitzname">{s.name}</span>
                  </div>
                ))}
                {Array.from({ length: frei }, (_, i) => (
                  <div key={`frei-${i}`} className="smtv__sitz is-frei">
                    <span className="smtv__sitzleer" aria-hidden="true" />
                    <span className="smtv__sitzname">{s("Frei")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="smtv__einstellungen">
              <div className="smtv__einstellung" role="group" aria-label={s("Länge")}>
                <p className="smtv__einstellabel">{s("Länge")}</p>
                <div className="smtv__segmente">
                  <button
                    type="button"
                    className={`smtv__segment${settings.laenge === "STANDARD" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.laenge === "STANDARD"}
                    disabled={busy}
                    data-sm-laenge="STANDARD"
                    onClick={() => setze("STANDARD", settings.edition)}
                  >
                    {s("Standard")}
                  </button>
                  <button
                    type="button"
                    className={`smtv__segment${settings.laenge === "BLITZ" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.laenge === "BLITZ"}
                    disabled={busy}
                    data-sm-laenge="BLITZ"
                    onClick={() => setze("BLITZ", settings.edition)}
                  >
                    {s("Blitz")}
                  </button>
                </div>
              </div>
              <div className="smtv__einstellung" role="group" aria-label={s("Edition")}>
                <p className="smtv__einstellabel">{s("Edition")}</p>
                <div className="smtv__segmente">
                  <button
                    type="button"
                    className={`smtv__segment${settings.edition === "STANDARD" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "STANDARD"}
                    disabled={busy}
                    data-sm-edition="STANDARD"
                    onClick={() => setze(settings.laenge, "STANDARD")}
                  >
                    {s("Standard")}
                  </button>
                  <button
                    type="button"
                    className={`smtv__segment${settings.edition === "TRINK" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "TRINK"}
                    disabled={busy}
                    data-sm-edition="TRINK"
                    onClick={() => setze(settings.laenge, "TRINK")}
                  >
                    {s("Trink")}
                  </button>
                </div>
              </div>
            </div>

            <p className="smtv__regeln" data-sm-regeln>
              {regelText}
            </p>

            {error ? (
              <p className="smtv__fehler" role="alert">
                {error}
              </p>
            ) : null}

            <div className="smtv__lobbyaktionen">
              <button
                type="button"
                className="smtv__btn smtv__btn--gold smtv__btn--gross"
                disabled={busy || !startBereit}
                data-sm-start
                onClick={() => void tvAction({ type: "START" })}
              >
                {s("Spiel starten")}
              </button>
              <div className="smtv__nebenaktionen">
                <button type="button" className="smtv__btn" disabled={busy} data-sm-neue-runde onClick={() => void neueRunde()}>
                  {s("Neue Runde")}
                </button>
                <button type="button" className="smtv__btn" disabled={busy} data-sm-close onClick={() => void lobbySchliessen()}>
                  {s("Lobby schließen")}
                </button>
                {kopfteil}
              </div>
              <p className="smtv__hinweis" data-sm-start-hinweis>
                {startBereit
                  ? s("Alle am Tisch verbinden ihr Handy. Der TV leitet die Runde.")
                  : s("Mindestens drei Spieler verbinden ihr Handy.")}
              </p>
            </div>
          </section>
        </div>
        <SpielBuehne spiel="schwarzmarkt" zustand="IDLE" />
      </main>
    );
  }

  const spielerListe: SmSpielerOeffentlich[] = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);
  const nameVon = (id: string | null): string => (id ? spielerListe.find((s) => s.id === id)?.name ?? "—" : "—");
  const geberName = nameVon(sicht.geberId);
  const zielName = nameVon(sicht.zielId);
  const trink = sicht.settings.edition === "TRINK";

  const kopfzeile = (
    <header className="smtv__kopf">
      <div className="smtv__marke">
        <KofferSymbol size={44} />
        <div>
          <p className="smtv__kicker">HAUSBOARD</p>
          <h1 className="smtv__titel">{s("SCHWARZMARKT")}</h1>
        </div>
      </div>
      <p className="smtv__meta">
        {s("Runde {n}", { n: sicht.runde })} · {s(PHASE_LABEL[sicht.phase ?? "KOFFER_INSIGHT"])} · {s("Code")} <span data-sm-code>{lobbyCode}</span>
      </p>
      <div className="smtv__uhrblock">
        {sicht.phase !== "GAME_OVER" ? (
          <div className="smtv__uhrtext">
            <span className="smtv__uhrlabel">{s("Zeit")}</span>
            <span className={`smtv__uhr${restMs <= 5000 && restMs > 0 ? " is-kritisch" : ""}`} data-sm-timer aria-live="off">
              {restText(restMs)}
            </span>
          </div>
        ) : null}
        {kopfteil}
      </div>
    </header>
  );

  const spielerSeite = (
    <aside className="smtv__seite" aria-label={s("Spieler")}>
      <ul className="smtv__spielerliste">
        {spielerListe.map((p) => {
          const tag = p.ausgeschieden
            ? s("Wett-Jury")
            : p.rolleInRunde === "GEBER"
              ? s("Geber")
              : p.rolleInRunde === "ZIEL"
                ? s("Ziel")
                : "";
          const maxPatronen = Math.max(3, p.leben);
          return (
            <li
              key={p.id}
              className={`smtv__spieler${p.rolleInRunde ? " is-aktiv" : ""}${p.ausgeschieden ? " is-aus" : ""}${
                !p.verbunden ? " is-weg" : ""
              }`}
              data-sm-spieler={p.id}
              data-leben={p.leben}
              data-ausgeschieden={p.ausgeschieden ? "1" : "0"}
              data-rolle={p.rolleInRunde ?? ""}
            >
              <span className="smtv__avatar" aria-hidden="true">
                {initial(p.name)}
              </span>
              <div className="smtv__ptext">
                <p className="smtv__pname">
                  <span>{p.name}</span>
                  {tag ? <span className={`smtv__tag${p.ausgeschieden ? " is-aus" : ""}`}>{tag}</span> : null}
                </p>
                <p className="smtv__pgeld">
                  <span data-sm-geld={p.id}>{formatiereGeld(p.geld)}</span>
                  <span className="smtv__patronen" role="img" aria-label={s("{n} Leben", { n: p.leben })}>
                    {Array.from({ length: maxPatronen }, (_, i) => (
                      <PatroneSymbol key={i} size={22} an={i < p.leben} />
                    ))}
                  </span>
                  {trink ? <span className="smtv__schluck">{p.schluckeGesamt}</span> : null}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );

  // --------------------------------------------------------------- GAME OVER
  if (sicht.phase === "GAME_OVER" && sicht.spielEnde) {
    const ende = sicht.spielEnde;
    const podium = [2, 1, 3]
      .map((platz) => ({ platz, eintrag: ende.rangliste.find((r) => r.platz === platz) }))
      .filter((x) => x.eintrag);
    return (
      <main
        className="smtv"
        ref={rootRef}
        aria-label={s("Schwarzmarkt Siegerehrung")}
        data-sm-status="ENDE"
        data-sm-phase="GAME_OVER"
        data-sm-gewinner={ende.gewinnerId}
      >
        <SmMotiv pfad="/kulissen/schwarzmarkt/schwarzmarkt-sieg.jpg" lcp klasse="is-sieg" />
        {kopfzeile}
        <section className="smtv__ende" data-sm-ende>
          <div className="smtv__endelinks">
            <p className="smtv__kicker">{s("SCHWARZMARKT · SIEGEREHRUNG")}</p>
            <h2 className="smtv__endetitel" data-sm-gewinner-name>
              {s("{n} gewinnt.", { n: ende.gewinnerName })}
            </h2>
            <p className="smtv__endegrund">
              {s(ende.grund === "LETZTER" ? "Letzter Lebender." : "Höchste Summe nach dem Rundenlimit.")}
            </p>
            <div className="smtv__podium" role="list" aria-label={s("Podium")}>
              {podium.map(({ platz, eintrag }) => (
                <div
                  key={platz}
                  role="listitem"
                  className={`smtv__podest is-platz-${platz}`}
                  data-sm-podium={platz}
                >
                  <span className="smtv__podestplatz">{platz}.</span>
                  <span className="smtv__podestname">{eintrag!.name}</span>
                  <span className="smtv__podestgeld">{formatiereGeld(eintrag!.geld)}</span>
                </div>
              ))}
            </div>
            <ul className="smtv__awards" aria-label={s("MVP-Auszeichnungen")}>
              {ende.awards.length === 0 ? (
                <li className="smtv__award is-leer">{s("Keine Auszeichnung in dieser Partie.")}</li>
              ) : (
                ende.awards.map((a) => (
                  <li key={a.id} className="smtv__award" data-sm-award={a.id}>
                    <span className="smtv__awardtitel">{s(a.titel)}</span>
                    <span className="smtv__awardname">{a.name}</span>
                    <span className="smtv__awardtext">
                      {a.id === "EISKALTER"
                        ? s("{n}× eiskalt selbst angenommen", { n: a.wert })
                        : a.id === "WITWENMACHERIN"
                          ? s("{n}× scharfen Koffer zugestellt", { n: a.wert })
                          : s("{x} auf Seitenwetten gesetzt", { x: formatiereGeld(a.wert) })}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
          <div className="smtv__enderechts">
            <h3 className="smtv__rangtitel">{s("Vermögensrangliste")}</h3>
            <ol className="smtv__rangliste" data-sm-rangliste>
              {ende.rangliste.map((r) => (
                <li key={r.spielerId} className={r.istGewinner ? "is-sieger" : ""} data-sm-rang={r.platz}>
                  <span className="smtv__rangplatz">{r.platz}.</span>
                  <span className="smtv__rangname">{r.name}</span>
                  <span className="smtv__ranggeld">{formatiereGeld(r.geld)}</span>
                </li>
              ))}
            </ol>
            <div className="smtv__endeaktionen">
              <button
                type="button"
                className="smtv__btn smtv__btn--gold"
                disabled={busy}
                data-sm-nochmal
                onClick={() => void tvAction({ type: "NOCHMAL" })}
              >
                {s("Nochmal")}
              </button>
              <button type="button" className="smtv__btn" disabled={busy} data-sm-neue-runde onClick={() => void neueRunde()}>
                {s("Neue Runde")}
              </button>
              <Link href="/tv/spiele" className="smtv__btn">
                {s("TV-Spiele")}
              </Link>
            </div>
          </div>
        </section>
        {abendOffen ? (
          <section className="smtv__abend" data-sm-abend data-sm-abend-partie={sicht.abend.partie} aria-label={s("Abendwertung")}>
            <p className="smtv__kicker">{s("SCHWARZMARKT · ABENDWERTUNG")}</p>
            <p className="smtv__abendmeta">
              {sicht.abend.partien.length === 1
                ? s("Partie {n} · {m} Partie am Abend", { n: sicht.abend.partie, m: sicht.abend.partien.length })
                : s("Partie {n} · {m} Partien am Abend", { n: sicht.abend.partie, m: sicht.abend.partien.length })}
            </p>
            <ul className="smtv__abendliste">
              <li className="smtv__abendkopf" aria-hidden="true">
                <span>{s("Person")}</span>
                <span>{s("Verdient")}</span>
                <span>{s("Ausgegeben")}</span>
                <span>{s("Netto")}</span>
              </li>
              {sicht.abend.spieler.map((p) => (
                <li key={p.spielerId} data-sm-abend-spieler={p.spielerId}>
                  <span className="smtv__abendname">
                    {p.name}
                    {p.siege > 0 ? ` · ${p.siege} ${s(p.siege === 1 ? "Sieg" : "Siege")}` : ""}
                  </span>
                  <span className="smtv__abendwert" data-sm-abend-verdient>
                    +{formatiereGeld(p.verdient)}
                  </span>
                  <span className="smtv__abendwert" data-sm-abend-ausgegeben>
                    −{formatiereGeld(p.ausgegeben)}
                  </span>
                  <span className="smtv__abendnetto" data-sm-abend-netto>
                    {p.netto < 0 ? "−" : "+"}
                    {formatiereGeld(Math.abs(p.netto))}
                  </span>
                </li>
              ))}
            </ul>
            <p
              className="smtv__abendhandel"
              data-sm-abend-handel={sicht.abend.besterHandel ? sicht.abend.besterHandel.spielerId : "keiner"}
            >
              {sicht.abend.besterHandel
                ? s("Bester Handel: {n}, +{b} ({t})", {
                    n: sicht.abend.besterHandel.name,
                    b: formatiereGeld(sicht.abend.besterHandel.betrag),
                    t: sicht.abend.besterHandel.text,
                  })
                : s("Bester Handel: keiner")}
            </p>
            <button
              type="button"
              className="smtv__btn smtv__btn--gold smtv__abendweiter"
              data-sm-abend-weiter
              onClick={() => setAbendOffen(false)}
            >
              {s("Zur Siegerehrung")}
            </button>
          </section>
        ) : null}
        {error ? (
          <p className="smtv__fehler smtv__fehler--ende" role="alert">
            {error}
          </p>
        ) : null}
        <SpielBuehne spiel="schwarzmarkt" zustand="SIEG_FREUDE" sieg impuls={smImpuls} />
      </main>
    );
  }

  // ------------------------------------------------------------------ SPIEL
  const phase = sicht.phase;
  const angebot = sicht.angebot;
  const reveal = sicht.reveal;
  const auktion = sicht.auktion;
  const revealMs = reveal ? Math.max(0, jetztMs - reveal.startAt) : -1;
  const revealAktiv = phase === "KOFFER_REVEAL" && reveal !== null;

  let statusInhalt: React.ReactNode = null;
  if (phase === "KOFFER_INSIGHT") {
    statusInhalt = (
      <div className="smtv__status" data-sm-statuszeile>
        <h2 className="smtv__statustitel">{s("{x} prüft den Koffer.", { x: geberName })}</h2>
        <p className="smtv__statustext">{s("Ziel wählen am Handy. Der Inhalt bleibt geheim.")}</p>
      </div>
    );
  } else if (phase === "OFFER_DECISION") {
    const zielHat = angebot?.zielEntscheidung ?? null;
    const geberHat = angebot?.geberEntscheidung ?? null;
    let titel = s("{x}, deine Entscheidung.", { x: zielName });
    let text = s("Annehmen oder zurückschieben. Die Seitenwetten laufen.");
    if (zielHat === "ANNEHMEN") {
      titel = s("{x} nimmt den Koffer an.", { x: zielName });
      text = s("Der Koffer bleibt beim Ziel.");
    } else if (zielHat === "ZURUECKSCHIEBEN" && geberHat === null) {
      titel = s("{x} schiebt zurück: {b}.", { x: zielName, b: formatiereGeld(angebot?.preis ?? 0) });
      text = s("{y} entscheidet: selbst annehmen oder zahlen.", { y: geberName });
    } else if (zielHat === "ZURUECKSCHIEBEN" && geberHat === "ANNEHMEN") {
      titel = s("{x} nimmt den Koffer selbst an.", { x: geberName });
      text = s("Der Koffer bleibt beim Geber.");
    } else if (zielHat === "ZURUECKSCHIEBEN" && geberHat === "ZAHLEN") {
      titel = s("{x} zahlt {b}.", { x: geberName, b: formatiereGeld(angebot?.preis ?? 0) });
      text = s("Der Koffer wird vernichtet.");
    }
    statusInhalt = (
      <div className="smtv__status" data-sm-statuszeile>
        <h2 className="smtv__statustitel">{titel}</h2>
        <p className="smtv__statustext">{text}</p>
      </div>
    );
  } else if (revealAktiv && reveal) {
    const stille = revealMs < 2000;
    const oeffnung = revealMs >= 2000 && revealMs < 2600;
    const effekt = revealMs >= 2600 && revealMs < 3400;
    if (stille) {
      statusInhalt = (
        <div className="smtv__status" data-sm-statuszeile data-sm-reveal-status="stille">
          <h2 className="smtv__funken">{s("Stille.")}</h2>
          <p className="smtv__statustext">{s("Zwei Sekunden. Dann öffnet sich der Koffer.")}</p>
        </div>
      );
    } else if (oeffnung) {
      statusInhalt = (
        <div className="smtv__status" data-sm-statuszeile data-sm-reveal-status="oeffnung">
          <h2 className="smtv__statustitel">
            <SchlossSymbol size={34} /> {s("Das Schloss öffnet sich.")}
          </h2>
          <p className="smtv__statustext">{reveal.opferName ? s("Beim Koffer: {x}", { x: reveal.opferName }) : s("Koffer geöffnet.")}</p>
        </div>
      );
    } else if (effekt) {
      statusInhalt = (
        <div className="smtv__status" data-sm-statuszeile data-sm-reveal-status="effekt">
          <h2 className="smtv__wirkung" data-sm-wirkung>
            {s(reveal.wirkungText)}
          </h2>
          {reveal.opferName ? <p className="smtv__statustext">{s("Beim Koffer: {x}", { x: reveal.opferName })}</p> : null}
        </div>
      );
    } else {
      const posten = reveal.seitenwetten?.posten ?? [];
      statusInhalt = (
        <div className="smtv__status" data-sm-statuszeile data-sm-reveal-status="wetten">
          <p className="smtv__wettkopf">
            {s(reveal.wirkungText)} · {s("Seitenwetten: {x}", { x: reveal.seitenwetten ? s(reveal.seitenwetten.ausgang === "WAHRHEIT" ? "Wahrheit" : "Bluff") : s("keine") })}
          </p>
          {posten.length === 0 ? (
            <p className="smtv__statustext" data-sm-keine-wetten>
              {s("Keine Seitenwetten.")}
            </p>
          ) : (
            <ul className="smtv__wettliste" data-sm-wettliste>
              {posten.map((p) => (
                <li key={p.spielerId} className={p.richtig ? "is-plus" : "is-minus"} data-sm-wettposten={p.spielerId}>
                  <span>{p.name}</span>
                  <span>
                    {p.delta >= 0 ? "+" : "−"}
                    {formatiereGeld(Math.abs(p.delta))}
                  </span>
                  {p.schlucke > 0 ? <span className="smtv__wettschluck">{s("{n} Schlucke", { n: p.schlucke })}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }
  } else if (phase === "AUCTION_ROUND" && auktion) {
    const ergebnis = auktion.ergebnis;
    statusInhalt = (
      <div className="smtv__status smtv__status--auktion" data-sm-statuszeile>
        {!auktion.abgeschlossen ? (
          <>
            <h2 className="smtv__statustitel">{s("Geheime Gebote am Handy.")}</h2>
            <p className="smtv__statustext">
              {s(auktion.geboteAnzahl === 1 ? "{n} Gebot liegt vor. Höchstbietender zahlt." : "{n} Gebote liegen vor. Höchstbietender zahlt.", {
                n: auktion.geboteAnzahl,
              })}
            </p>
          </>
        ) : ergebnis && ergebnis.gewinnerId ? (
          <>
            <h2 className="smtv__statustitel" data-sm-auktion-ergebnis>
              <HammerSymbol size={34} /> {s("Zuschlag: {x} · {b}", { x: ergebnis.gewinnerName ?? "?", b: formatiereGeld(ergebnis.betrag) })}
            </h2>
            <p className="smtv__statustext">
              {auktion.titel}: {ergebnis.text}
            </p>
          </>
        ) : (
          <>
            <h2 className="smtv__statustitel" data-sm-auktion-ergebnis>
              {s("Kein Gebot.")}
            </h2>
            <p className="smtv__statustext">{s("Der Umschlag wandert zurück.")}</p>
          </>
        )}
      </div>
    );
  } else if (phase === "ROUND_END") {
    const pleite = sicht.ereignisse.filter(
      (e) => e.art === "PLEITE" && e.bei >= sicht.phaseEndetAt - 3500 - 50,
    );
    statusInhalt = (
      <div className="smtv__status" data-sm-statuszeile>
        <h2 className="smtv__statustitel">{s("Runde {n} vorbei.", { n: sicht.runde })}</h2>
        {pleite.length > 0 ? (
          <p className="smtv__statustext" data-sm-pleite>
            {pleite.map((e) => s(e.text)).join(" ")}
          </p>
        ) : (
          <p className="smtv__statustext">{s("Gleich geht es weiter.")}</p>
        )}
      </div>
    );
  }

  const auktionsBuehne = auktion ? (
    <section
      className={`smtv__auktion${auktion.abgeschlossen ? " is-zuschlag" : ""}${auktion.abgeschlossen && !auktion.ergebnis?.gewinnerId ? " is-leer" : ""}`}
      data-sm-auktion
      data-sm-auktion-status={!auktion.abgeschlossen ? "offen" : auktion.ergebnis?.gewinnerId ? "zuschlag" : "leer"}
      data-sm-auktion-umschlag={auktion.umschlagId}
    >
      <span className="smtv__umschlag" aria-hidden="true">
        <UmschlagSymbol size={150} />
      </span>
      <div className="smtv__auktiontext">
        <p className="smtv__kicker">{s("Schwarzer Umschlag · Auktion in Runde {n}", { n: sicht.runde })}</p>
        <h2 className="smtv__auktionstitel" data-sm-auktion-titel>
          {auktion.titel}
        </h2>
        <p className="smtv__auktionbeschreibung">{auktion.text}</p>
      </div>
    </section>
  ) : null;

  const goldOffen = revealAktiv && reveal?.koffer === "GOLD" && revealMs >= 2600;
  const umschlagGros = phase === "AUCTION_ROUND" && auktion !== null;
  const stilleMoment = revealAktiv && revealMs < 2600;
  const motivPfad = goldOffen
    ? "/kulissen/schwarzmarkt/schwarzmarkt-oeffnung.jpg"
    : umschlagGros || stilleMoment
      ? "/kulissen/schwarzmarkt/schwarzmarkt-umschlag.jpg"
      : null;
  const motivLcp = goldOffen;
  const motivKlasse = goldOffen ? "is-oeffnung" : "is-umschlag";

  return (
    <main
      className="smtv smtv--spiel"
      ref={rootRef}
      aria-label={s("Schwarzmarkt")}
      data-sm-status="RUNNING"
      data-sm-phase={phase ?? ""}
      data-sm-runde={sicht.runde}
    >
      {motivPfad ? (
        <SmMotiv pfad={motivPfad} lcp={motivLcp} klasse={motivKlasse} />
      ) : (
        <div className="smtv__bg smtv__bg--dunkel" aria-hidden="true" />
      )}
      {kopfzeile}
      <div className="smtv__spiel">
        <div className="smtv__buehnebereich">
          {phase === "AUCTION_ROUND" && auktion ? (
            auktionsBuehne
          ) : phase === "ROUND_END" ? (
            <div className="smtv__rundeende" aria-hidden="true">
              <span className="smtv__rundeendezeichen">
                <KofferSymbol size={96} />
              </span>
            </div>
          ) : (
            <SchwarzmarktBuehne
              phase={phase}
              geberName={geberName}
              zielName={zielName}
              reveal={reveal}
              jetzt={jetztMs}
              wettenAnzahl={sicht.wettenAnzahl}
              reduziert={reduziert}
            />
          )}
          {statusInhalt}
        </div>
        {spielerSeite}
      </div>
      {error ? (
        <p className="smtv__fehler smtv__fehler--spiel" role="alert">
          {error}
        </p>
      ) : null}
      <SpielBuehne spiel="schwarzmarkt" zustand={"AUKTION" in {} ? "AKTION" : sicht.phase === "GAME_OVER" ? "SIEG_FREUDE" : "AKTIV_BEREIT"} impuls={smImpuls} sieg={sicht.phase === "GAME_OVER"} />
    </main>
  );
}
