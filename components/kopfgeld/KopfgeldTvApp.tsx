"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import { useTvKeyartBack } from "@/components/tv/TvKeyart";
import type { LobbyView } from "@/lib/lobby/kinds";
import { naechsteKopfgeldAnsage, type KopfgeldAnsage } from "@/lib/kopfgeld/ansage";
import { aktVonFeld } from "@/lib/kopfgeld/felder";
import {
  KOPFGELD_ANSAGE_MS,
  type KopfgeldAktion,
  type KopfgeldEdition,
  type KopfgeldLength,
  type KopfgeldPhase,
  type KopfgeldTvSicht,
} from "@/lib/kopfgeld/types";
import KopfgeldTvFinale from "./KopfgeldTvFinale";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import KopfgeldTvRing from "./KopfgeldTvRing";
import KopfgeldTvStage from "./KopfgeldTvStage";
import { useKopfgeldRoom } from "./useKopfgeldRoom";
import "./kopfgeld-tv.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const PHASE_LABEL: Record<KopfgeldPhase, string> = {
  TURN_START: "Zugbeginn",
  INTERVENTION_WINDOW: "Sabotagefenster",
  ROLL_AND_MOVE: "Wurf",
  FIELD_RESOLVE: "Feld",
  MINIGAME_ACTIVE: "Duell",
  ROUND_SUMMARY: "Rundenende",
  FINAL_REVEAL: "Finale",
};

const MAX_SPIELER = 6;

function tokenKlasse(sitz: number): string {
  return `kftoken kftoken--s${sitz}`;
}

export default function KopfgeldTvApp({ initialLobby }: { initialLobby: LobbyView | null }) {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const rootRef = useRef<HTMLElement | null>(null);
  useTvFocus(rootRef);
  const zurueck = useTvKeyartBack();

  const [lobbyCode, setLobbyCode] = useState(initialLobby?.code ?? "");
  const { state, setState, ended, setEnded } = useKopfgeldRoom<KopfgeldTvSicht>(
    lobbyCode,
    "tv",
    initialLobby?.kopfgeld ?? null,
  );
  const sicht = state && state.code === lobbyCode ? state : null;
  const impuls = useSpielImpuls("kopfgeld", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [origin, setOrigin] = useState("https://hausnsu.de");
  const [ansage, setAnsage] = useState<KopfgeldAnsage | null>(null);
  const letzteAnsageFolge = useRef<number | null>(null);
  const ansageSicht = sicht?.status === "RUNNING" ? sicht : null;

  // Ruhige Ansage nur bei neuem Ereignis „Kopfgeld gesetzt“ oder „erledigt“.
  useEffect(() => {
    if (!ansageSicht) {
      letzteAnsageFolge.current = null;
      setAnsage(null);
      return;
    }
    const hoechste = ansageSicht.ereignisse.reduce((max, e) => Math.max(max, e.folge), 0);
    if (letzteAnsageFolge.current === null) {
      letzteAnsageFolge.current = hoechste;
      return;
    }
    const neu = naechsteKopfgeldAnsage(ansageSicht.ereignisse, ansageSicht.spieler, letzteAnsageFolge.current);
    letzteAnsageFolge.current = hoechste;
    if (neu) setAnsage(neu);
  }, [ansageSicht]);

  useEffect(() => {
    if (!ansage) return;
    const timer = window.setTimeout(() => setAnsage(null), KOPFGELD_ANSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [ansage]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin || "https://hausnsu.de");
  }, []);

  // Der Ruhebildschirm bleibt ruhig, solange eine Partie läuft.
  useEffect(() => {
    const wake = () => window.dispatchEvent(new Event("tv-activity"));
    wake();
    if (sicht?.revision === undefined) return;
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
      if (
        active &&
        rootRef.current?.contains(active) &&
        (active.tagName === "BUTTON" || active.tagName === "A")
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [zurueck]);

  const tvAction = useCallback(
    async (aktion: KopfgeldAktion) => {
      if (!lobbyCode || busy) return;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/kopfgeld/${lobbyCode}/action/tv`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(aktion),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; state?: KopfgeldTvSicht }
          | null;
        if (data?.state) setState(data.state);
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
      const res = await fetch("/api/kopfgeld/new", { method: "POST" });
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

  const jetzt = now || sicht?.now || Date.now();

  if (!lobbyCode) {
    return (
      <main className="kftv" ref={rootRef} aria-label={s("Kopfgeld")}>
        <div className="kftv__bg" aria-hidden="true" />
        <div className="kftv__warte">
          <p className="kftv__kicker">{s("HAUSBOARD · KOPFGELD")}</p>
          <h1 className="kftv__wartetitel">{s("Kopfgeld")}</h1>
          <p className="kftv__wartetext">{s("Die Lobby wird geöffnet.")}</p>
          <button type="button" className="kftv__btn kftv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
            {s("Neue Runde")}
          </button>
        </div>
      </main>
    );
  }

  if (!sicht) {
    return (
      <main className="kftv" ref={rootRef} aria-label={s("Kopfgeld")}>
        <div className="kftv__bg" aria-hidden="true" />
        {ended ? (
          <div className="kftv__warte" data-kopfgeld-ende>
            <p className="kftv__kicker">{s("HAUSBOARD · KOPFGELD")}</p>
            <h1 className="kftv__wartetitel">{s("Runde beendet")}</h1>
            <p className="kftv__wartetext">{s("Der Code gilt nicht mehr.")}</p>
            <div className="kftv__warteaktionen">
              <button type="button" className="kftv__btn kftv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
                {s("Neue Runde")}
              </button>
              <Link href="/tv/spiele" className="kftv__btn">
                {s("TV-Spiele")}
              </Link>
            </div>
            {error ? <p className="kftv__fehler" role="alert">{error}</p> : null}
          </div>
        ) : (
          <div className="kftv__warte">
            <p className="kftv__kicker">{s("HAUSBOARD · KOPFGELD")}</p>
            <h1 className="kftv__wartetitel">{s("Kopfgeld")}</h1>
            <p className="kftv__wartetext">{s("Die Runde wird geladen.")}</p>
          </div>
        )}
      </main>
    );
  }

  if (sicht.status === "LOBBY") {
    const settings = sicht.settings;
    const spieler = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);
  const fuehrender = [...sicht.spieler].sort((a, b) => b.feld - a.feld || b.chips - a.chips)[0] ?? null;
  const kfZustand = sicht.phase === "MINIGAME_ACTIVE" ? "AKTION" : "AKTIV_BEREIT";
    const frei = Math.max(0, MAX_SPIELER - spieler.length);
    const startBereit = spieler.length >= 2 && spieler.length <= MAX_SPIELER;
    const qrText = `${origin}/verbinden?code=${lobbyCode}`;
    const setze = (length: KopfgeldLength, edition: KopfgeldEdition) => {
      if (length === settings.length && edition === settings.edition) return;
      void tvAction({ type: "SET_SETTINGS", length, edition });
    };
    return (
      <main className="kftv" ref={rootRef} aria-label={s("Kopfgeld Lobby")} data-kopfgeld-status="LOBBY">
        <div className="kftv__bg" aria-hidden="true" />
        <div className="kftv__lobby">
          <section className="kftv__lobbylinks">
            <p className="kftv__kicker">{s("HAUSBOARD · KOPFGELD")}</p>
            <h1 className="kftv__titelgross">{s("KOPFGELD")}</h1>
            <span className="kftv__strich" aria-hidden="true" />
            <p className="kftv__claim">{s("Jagd auf den Führenden.")}</p>

            <div className="kftv__codepanel">
              <div>
                <p className="kftv__codelabel">{s("Runden-Code")}</p>
                <p className="kftv__code" data-kopfgeld-code>
                  {lobbyCode}
                </p>
                <p className="kftv__codeurl">{s("Auf hausnsu.de/verbinden eingeben")}</p>
              </div>
              <div className="kftv__qr">
                <img src={`/api/qr?text=${encodeURIComponent(qrText)}`} alt={s("QR-Code zu {x}", { x: qrText })} />
              </div>
            </div>
          </section>

          <section className="kftv__lobbyrechts">
            <div className="kftv__spielerbox">
              <div className="kftv__boxkopf">
                <h2>{s("Spieler")}</h2>
                <p>
                  {spieler.length} von {MAX_SPIELER}
                </p>
              </div>
              <div className="kftv__sitze">
                {spieler.map((s) => (
                  <div key={s.id} className="kftv__sitz is-voll" data-sitz={s.sitz}>
                    <span className={tokenKlasse(s.sitz)}>{s.name.slice(0, 1).toUpperCase()}</span>
                    <span className="kftv__sitzname">{s.name}</span>
                  </div>
                ))}
                {Array.from({ length: frei }, (_, i) => (
                  <div key={`frei-${i}`} className="kftv__sitz is-frei">
                    <span className="kftv__sitzleer" aria-hidden="true" />
                    <span className="kftv__sitzname">{s("Frei")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="kftv__einstellungen">
              <div className="kftv__einstellung" role="group" aria-label={s("Ringlänge")}>
                <p className="kftv__einstellabel">{s("Ring")}</p>
                <div className="kftv__segmente">
                  <button
                    type="button"
                    className={`kftv__segment${settings.length === "standard" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.length === "standard"}
                    disabled={busy}
                    onClick={() => setze("standard", settings.edition)}
                  >
                    Standard 36
                  </button>
                  <button
                    type="button"
                    className={`kftv__segment${settings.length === "blitz" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.length === "blitz"}
                    disabled={busy}
                    onClick={() => setze("blitz", settings.edition)}
                  >
                    Blitz 20
                  </button>
                </div>
              </div>
              <div className="kftv__einstellung" role="group" aria-label={s("Edition")}>
                <p className="kftv__einstellabel">{s("Edition")}</p>
                <div className="kftv__segmente">
                  <button
                    type="button"
                    className={`kftv__segment${settings.edition === "standard" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "standard"}
                    disabled={busy}
                    onClick={() => setze(settings.length, "standard")}
                  >
                    {s("Standard")}
                  </button>
                  <button
                    type="button"
                    className={`kftv__segment${settings.edition === "trink" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "trink"}
                    disabled={busy}
                    onClick={() => setze(settings.length, "trink")}
                  >
                    {s("Trink")}
                  </button>
                </div>
              </div>
            </div>

            {error ? (
              <p className="kftv__fehler" role="alert">
                {error}
              </p>
            ) : null}

            <div className="kftv__lobbyaktionen">
              <button
                type="button"
                className="kftv__btn kftv__btn--gold kftv__btn--gross"
                disabled={busy || !startBereit}
                onClick={() => void tvAction({ type: "START" })}
              >
                {s("Runde starten")}
              </button>
              <div className="kftv__nebenaktionen">
                <button type="button" className="kftv__btn" disabled={busy} onClick={() => void neueRunde()}>
                  {s("Neue Runde")}
                </button>
                <button type="button" className="kftv__btn" disabled={busy} onClick={() => void lobbySchliessen()}>
                  {s("Lobby schließen")}
                </button>
              </div>
              <p className="kftv__hinweis" data-start-hinweis>
                {startBereit
                  ? s("Alle am Tisch verbinden ihr Handy. Der TV leitet die Runde.")
                  : s("Mindestens zwei Spieler verbinden ihr Handy.")}
              </p>
            </div>
          </section>
        </div>
        <SpielBuehne spiel="kopfgeld" zustand="IDLE" />
      </main>
    );
  }

  if (sicht.status === "FINAL") {
    return (
      <main className="kftv kftv--finale" ref={rootRef} aria-label={s("Kopfgeld Finale")} data-kopfgeld-status="FINAL">
        <div className="kftv__bg" aria-hidden="true" />
        <KopfgeldTvFinale
          sicht={sicht}
          busy={busy}
          error={error}
          onNochmal={() => void tvAction({ type: "RESTART" })}
          onNeueRunde={() => void neueRunde()}
        />
        <SpielBuehne spiel="kopfgeld" zustand="SIEG_FREUDE" sieg impuls={impuls} />
      </main>
    );
  }

  const aktiv = sicht.spieler.find((s) => s.id === sicht.aktiverId) ?? null;
  const akt = "I".repeat(Math.min(3, Math.max(1, aktVonFeld(aktiv?.feld ?? 1, sicht.settings.length))));
  const phaseText = s(sicht.phase ? PHASE_LABEL[sicht.phase] : "Bereit");
  const letztes = s([...sicht.ereignisse].reverse().find((e) => e.text)?.text ?? "Die Runde beginnt.");
  const traeger = sicht.kopfgeld.traegerId
    ? (sicht.spieler.find((s) => s.id === sicht.kopfgeld.traegerId)?.name ?? s("Unbekannt"))
    : null;
  const spieler = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);
  const fuehrender = [...sicht.spieler].sort((a, b) => b.feld - a.feld || b.chips - a.chips)[0] ?? null;
  const kfZustand = sicht.phase === "MINIGAME_ACTIVE" ? "AKTION" : "AKTIV_BEREIT";

  return (
    <main className="kftv" ref={rootRef} aria-label={s("Kopfgeld")} data-kopfgeld-status="RUNNING">
      <div className="kftv__bg" aria-hidden="true" />
      <div className="kftv__spiel">
        <header className="kftv__kopf">
          <div className="kftv__marke">
            <span className="kftv__mark" aria-hidden="true" />
            <div>
              <p className="kftv__kicker">HAUSBOARD</p>
              <h1 className="kftv__titel">{s("KOPFGELD")}</h1>
            </div>
          </div>
          <p className="kftv__meta">
            {s("Runde {n}", { n: sicht.runde })} · {s("Akt {x}", { x: akt })} · {sicht.settings.length === "blitz" ? s("Blitz") : s("Standard")}
            {sicht.settings.edition === "trink" ? ` · ${s("Trink")}` : ""}
          </p>
          <div className="kftv__kopfrechts">
            <p className={`kftv__bounty${traeger ? " is-aktiv" : ""}`} data-kopfgeld-bounty>
              {traeger
                ? `${s("Kopfgeld: {x} · {n} Felder", { x: traeger, n: sicht.kopfgeld.wert })}${sicht.kopfgeld.schild ? s(" · Schild") : ""}`
                : s("Kein Kopfgeld")}
            </p>
            <p className="kftv__phase">
              {phaseText} · {s("Code")} <span data-kopfgeld-code>{lobbyCode}</span>
            </p>
          </div>
        </header>

        <div className="kftv__buehne">
          <div className="kftv__ringbereich" data-phase={sicht.phase ?? ""}>
            <KopfgeldTvRing sicht={sicht} now={jetzt} />
            <KopfgeldTvStage sicht={sicht} now={jetzt} />
          </div>

          <aside className="kftv__seite" aria-label={s("Spieler und Felder")}>
            <ul className="kftv__spielerliste">
              {spieler.map((p) => (
                <li
                  key={p.id}
                  className={`kftv__spieler${p.id === sicht.aktiverId ? " is-aktiv" : ""}${
                    p.id === sicht.kopfgeld.traegerId ? " is-kopfgeld" : ""
                  }`}
                  data-spieler={p.id}
                >
                  <span className={tokenKlasse(p.sitz)}>{p.name.slice(0, 1).toUpperCase()}</span>
                  <div className="kftv__spielertext">
                    <p className="kftv__spielername">
                      <span>{p.name}</span>
                      {p.id === sicht.aktiverId ? <span className="kftv__amzug">{s("am Zug")}</span> : null}
                      {!p.verbunden ? <span className="kftv__amzug kftv__weg">{s("getrennt")}</span> : null}
                    </p>
                    <p className="kftv__spielerzeile">
                      {s(p.chips === 1 ? "Feld {n} · {m} Chip" : "Feld {n} · {m} Chips", { n: p.feld, m: p.chips })}
                    </p>
                    {sicht.settings.edition === "trink" ? (
                      <p className="kftv__spielerzeile">
                        {p.schlucke} {s(p.schlucke === 1 ? "Schluck" : "Schlucke")}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        {ansage ? (
          <section className="kfansage" role="status" aria-live="polite" data-kg-ansage={ansage.art}>
            <p className="kfansage__kicker">{ansage.art === "GESETZT" ? s("Kopfgeld gesetzt") : s("Kopfgeld erledigt")}</p>
            <p className="kfansage__titel">
              {ansage.art === "GESETZT"
                ? s("Kopfgeld auf {x}", { x: ansage.aufWen })
                : s("{x} kassiert von {y}", { x: ansage.wer, y: ansage.aufWen })}
            </p>
            <p className="kfansage__betrag">
              {ansage.wert} {s(ansage.wert === 1 ? "Feld" : "Felder")}
            </p>
            <p className="kfansage__zeit">
              {s("{t} Uhr", {
                t: new Intl.DateTimeFormat(sprache === "en" ? "en-GB" : "de-DE", {
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(ansage.bei)),
              })}
            </p>
            <button type="button" className="kfansage__ok" data-kg-ansage-ok onClick={() => setAnsage(null)}>
              OK
            </button>
          </section>
        ) : null}

        <footer className="kftv__ticker" aria-live="polite">
          <span className="kftv__tickerstrich" aria-hidden="true" />
          <p>{letztes}</p>
        </footer>

        {error ? (
          <p className="kftv__fehler kftv__fehler--spiel" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <SpielBuehne spiel="kopfgeld" zustand={kfZustand} impuls={impuls} sieg={Boolean(fuehrender && fuehrender.feld >= (sicht.settings.length === "blitz" ? 20 : 36))} />
    </main>
  );
}
