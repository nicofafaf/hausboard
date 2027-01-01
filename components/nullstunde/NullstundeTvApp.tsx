"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import { useTvKeyartBack } from "@/components/tv/TvKeyart";
import type { LobbyView } from "@/lib/lobby/kinds";
import { armKlang, nsStumm, setNsStumm, spieleNsTon } from "@/lib/nullstunde/audio";
import {
  NULLSTUNDE_TARN_TEXT,
  type NullstundeEdition,
  type NullstundeLockdownProtokoll,
  type NullstundePhase,
  type NullstundeProtokoll,
  type NullstundeSchwierigkeit,
  type NullstundeSpielerOeffentlich,
  type NullstundeTvAktion,
  type NullstundeTvSicht,
} from "@/lib/nullstunde/types";
import NullstundeTresor from "./NullstundeTresor";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import { AbzeichenSymbol, EingabeSchlossSymbol, LockdownSymbol, RissSymbol } from "./NullstundeSymbole";
import { useNullstundeRoom } from "./useNullstundeRoom";
import "./nullstunde-tv.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";

const MAX_SPIELER = 8;
const PROTOKOLL_TAKT_MS = 380;
const PROTOKOLL_TAKT_RUHIG_MS = 120;
const PROTOKOLL_SEITE = 12;
const SEITEN_PAUSE_MS = 2200;

function zeitText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type Uebersetzer = (deutsch: string, werte?: Record<string, string | number>) => string;

function uhrzeitText(ts: number, sprache: Sprache): string {
  return new Intl.DateTimeFormat(sprache === "en" ? "en-GB" : "de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(ts));
}

function ausgangText(p: NullstundeProtokoll, s: Uebersetzer): string {
  if (p.ausgang === "LOYALISTEN_SIEG") {
    return s(p.grund === "SABOTEUR_ENTLARVT"
      ? "Der Saboteur wurde im Lockdown entlarvt."
      : "Alle Zylinder sind offen.");
  }
  return s(p.grund === "TRESOR_EXPLODIERT"
    ? "Der Tresor ist explodiert."
    : "Die Zeit ist abgelaufen.");
}

function ergebnisText(l: NullstundeLockdownProtokoll, s: Uebersetzer): string {
  const e = l.ergebnis;
  switch (e.art) {
    case "ENTLARVT":
      return s("{x} ist der Saboteur ({n} Stimmen)", {
        x: l.stimmen.find((st) => st.zielId === e.zielId)?.zielName ?? s("Saboteur"),
        n: e.ja,
      });
    case "GESPERRT":
      return s("{x} ist unschuldig und gesperrt ({n} Stimmen)", {
        x: l.stimmen.find((st) => st.zielId === e.zielId)?.zielName ?? s("Unschuldig"),
        n: e.ja,
      });
    case "GLEICHSTAND":
      return s("Gleichstand ({n} je), niemand gesperrt", { n: e.ja });
    case "KEINE_MEHRHEIT":
      return s("keine Mehrheit, niemand gesperrt");
  }
}


interface ProtokollZeile {
  id: string;
  text: string;
  art: "CODE" | "ROLLE" | "HINWEIS" | "EINGABE" | "LOCKDOWN" | "TRINK" | "AUSGANG";
  rolle?: "SABOTEUR" | "LOYALIST";
  spielerId?: string;
}

/** Baut die Protokollzeilen in fester Reihenfolge: Code, Rollen, Eingaben, Lockdowns, Trink, Ausgang. */
export function protokollZeilen(p: NullstundeProtokoll, s: Uebersetzer, sprache: Sprache = "de"): ProtokollZeile[] {
  const zeilen: ProtokollZeile[] = [];
  zeilen.push({ id: "code", art: "CODE", text: s("Code: {x}", { x: p.code.join(" · ") }) });

  for (const r of p.rollen) {
    const rolle = s(r.rolle === "SABOTEUR" ? "Saboteur" : "Loyalist");
    let text = s("{name}: {rolle}", { name: r.name, rolle });
    if (r.auftragText) {
      text += s(" · Auftrag: {x} · {y}", {
        x: r.auftragText,
        y: s(r.auftragErfuellt ? "erfüllt" : "nicht erfüllt"),
      });
    }
    zeilen.push({ id: `rolle-${r.spielerId}`, art: "ROLLE", text, rolle: r.rolle, spielerId: r.spielerId });
  }
  for (const r of p.rollen) {
    for (const h of r.hinweise) {
      zeilen.push({ id: `hinweis-${r.spielerId}-${h}`, art: "HINWEIS", text: s("Hinweis für {n}: {h}", { n: r.name, h }), spielerId: r.spielerId });
    }
  }
  if (p.eingaben.length === 0) {
    zeilen.push({ id: "eingabe-0", art: "EINGABE", text: s("Keine Eingabe.") });
  }
  for (const e of p.eingaben) {
    zeilen.push({
      id: `eingabe-${e.nr}`,
      art: "EINGABE",
      text: s("{t} · {n} · Zylinder {z} · Ziffer {d} · {r} · Sicherungen {s}", {
        t: uhrzeitText(e.bei, sprache),
        n: e.name,
        z: e.zylinder + 1,
        d: e.ziffer,
        r: s(e.richtig ? "richtig" : "falsch"),
        s: e.sicherungenDanach,
      }),
      spielerId: e.spielerId,
    });
  }
  for (const [index, l] of p.lockdowns.entries()) {
    const stimmen = l.stimmen.length
      ? l.stimmen.map((st) => `${st.waehlerName} → ${st.zielName}`).join(", ")
      : s("keine Stimmen");
    zeilen.push({
      id: `lockdown-${index}`,
      art: "LOCKDOWN",
      text: s("Lockdown von {x}: {v} · {e}", {
        x: l.ausgeloestVonName,
        v: stimmen,
        e: ergebnisText(l, s),
      }),
    });
  }
  for (const t of p.trink) {
    if (t.posten.length === 0) {
      zeilen.push({ id: `trink-${t.spielerId}`, art: "TRINK", text: s("Trink-Abrechnung {n}: 0 Schlucke (gesamt {g})", { n: t.name, g: t.gesamt }), spielerId: t.spielerId });
      continue;
    }
    const posten = t.posten
      .map((post) => `${post.text}${post.gedeckelt > 0 ? ` ${s("({n} gedeckelt)", { n: post.gedeckelt })}` : ""}`)
      .join(" + ");
    zeilen.push({
      id: `trink-${t.spielerId}`,
      art: "TRINK",
      text: s("Trink-Abrechnung {n}: {p} = {s} Schlucke (gesamt {g})", {
        n: t.name,
        p: posten,
        s: t.summe,
        g: t.gesamt,
      }),
      spielerId: t.spielerId,
    });
  }
  zeilen.push({
    id: "ausgang",
    art: "AUSGANG",
    text: `${s(p.ausgang === "LOYALISTEN_SIEG" ? "LOYALISTEN-SIEG" : "SABOTEUR-SIEG")} · ${ausgangText(p, s)}`,
  });
  return zeilen;
}

/**
 * Protokoll-Enthüllung: Zeile für Zeile im Takt, danach Seitenpause. Bei
 * reduzierter Bewegung erscheinen die Zeilen ruhig ohne Übergang (120 ms).
 */
function useProtokollTakt(anzahl: number, reduzierteBewegung: boolean) {
  const [sichtbar, setSichtbar] = useState(0);
  const [seite, setSeite] = useState(0);
  const seiten = Math.max(1, Math.ceil(anzahl / PROTOKOLL_SEITE));

  useEffect(() => {
    setSichtbar(0);
    setSeite(0);
  }, [anzahl]);

  useEffect(() => {
    if (anzahl <= 0) return;
    if (sichtbar >= anzahl) return;
    const aufSeite = Math.floor(sichtbar / PROTOKOLL_SEITE);
    const takt = reduzierteBewegung ? PROTOKOLL_TAKT_RUHIG_MS : PROTOKOLL_TAKT_MS;
    const letzteDerSeite = sichtbar > 0 && sichtbar % PROTOKOLL_SEITE === 0;
    const warten = letzteDerSeite ? SEITEN_PAUSE_MS : takt;
    const timer = window.setTimeout(() => {
      if (sichtbar > 0 && sichtbar % PROTOKOLL_SEITE === 0) setSeite(aufSeite);
      setSichtbar((wert) => Math.min(anzahl, wert + 1));
    }, warten);
    return () => window.clearTimeout(timer);
  }, [anzahl, reduzierteBewegung, sichtbar]);

  const sichtbareSeite = Math.min(seiten - 1, Math.floor((Math.max(0, sichtbar - 1)) / PROTOKOLL_SEITE));
  const zeilenAufSeite = Math.min(PROTOKOLL_SEITE, Math.max(0, sichtbar - sichtbareSeite * PROTOKOLL_SEITE));
  return { sichtbar, seite: sichtbareSeite, seiten, zeilenAufSeite };
}

export default function NullstundeTvApp({ initialLobby }: { initialLobby: LobbyView | null }) {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const rootRef = useRef<HTMLElement | null>(null);
  useTvFocus(rootRef);
  const zurueck = useTvKeyartBack();

  const [lobbyCode, setLobbyCode] = useState(initialLobby?.code ?? "");
  const { state, setState, ended, setEnded } = useNullstundeRoom<NullstundeTvSicht>(
    lobbyCode,
    "tv",
    initialLobby?.nullstunde ?? null,
  );
  const sicht = state && state.code === lobbyCode ? state : null;
  const nsImpuls = useSpielImpuls("nullstunde", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [origin, setOrigin] = useState("https://hausnsu.de");
  const [stumm, setStumm] = useState(false);
  const [reduziert, setReduziert] = useState(false);
  const letzterTon = useRef<string>("");
  const letzterTakt = useRef<string>("");

  useEffect(() => {
    setStumm(nsStumm());
    const tick = () => setNow(Date.now());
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
    async (aktion: NullstundeTvAktion) => {
      if (!lobbyCode || busy) return;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/nullstunde/${lobbyCode}/action/tv`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(aktion),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; sicht?: NullstundeTvSicht | null }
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
      const res = await fetch("/api/nullstunde/new", { method: "POST" });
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
    setNsStumm(neu);
  }, [stumm]);

  const jetzt = now || sicht?.now || Date.now();

  // Restzeit des Tresors lokal weiterzählen, zwischen den Serverständen.
  const restMs = useMemo(() => {
    if (!sicht) return 0;
    if (sicht.phase === "TRESOR_ACTIVE") {
      return Math.max(0, sicht.restMs - Math.max(0, jetzt - sicht.now));
    }
    if (sicht.phase === "LOCKDOWN_VOTE") return Math.max(0, sicht.eingefrorenRestMs);
    return sicht.restMs;
  }, [jetzt, sicht]);

  // Wirkung → Ton (TV vibriert nicht).
  useEffect(() => {
    if (!sicht) return;
    const w = sicht.wirkung;
    if (!w) return;
    const key = `${w.art}-${w.nr}`;
    if (letzterTon.current === key) return;
    letzterTon.current = key;
    if (w.art === "RICHTIG") spieleNsTon("stahlriegel");
    else if (w.art === "FALSCH") spieleNsTon("subbassalarm");
    else if (w.art === "LOCKDOWN_START") spieleNsTon("lockdown");
    else if (w.art === "LOCKDOWN_ENDE") {
      const letzte = [...sicht.ereignisse].reverse().find((e) => e.art.startsWith("LOCKDOWN_"));
      if (letzte?.art === "LOCKDOWN_GESPERRT") spieleNsTon("gesperrt");
    }
  }, [sicht]);

  // Rundenende: Tresor-Öffnung oder tiefer Saboteur-Sieg, genau einmal je Runde.
  useEffect(() => {
    if (!sicht || sicht.status !== "ENDE" || !sicht.protokoll) return;
    const endeKey = `ENDE-${sicht.protokoll.beendetAt}-${sicht.runde}`;
    if (letzterTon.current === endeKey) return;
    letzterTon.current = endeKey;
    if (sicht.protokoll.ausgang === "LOYALISTEN_SIEG") spieleNsTon("tresor_oeffnung");
    else spieleNsTon("sieg");
  }, [sicht]);

  // Tick und Herzschlag in den letzten Sekunden.
  useEffect(() => {
    if (!sicht || sicht.status !== "RUNNING" || sicht.phase !== "TRESOR_ACTIVE") return;
    const sekunde = Math.ceil(restMs / 1000);
    if (sekunde <= 0) return;
    const key = `T-${sicht.runde}-${sicht.phaseEndetAt}-${sekunde}`;
    if (letzterTakt.current === key) return;
    letzterTakt.current = key;
    if (sekunde <= 10) spieleNsTon("tick");
    else if (sekunde < 30) spieleNsTon("herzschlag");
  }, [restMs, sicht]);

  const protokoll = sicht?.protokoll ?? null;
  const takt = useProtokollTakt(protokoll ? protokollZeilen(protokoll, s, sprache).length : 0, reduziert);
  const protokollAlle = useMemo(() => (protokoll ? protokollZeilen(protokoll, s, sprache) : []), [protokoll, s, sprache]);

  // Klick je neuer Protokollzeile.
  const letzteKlickZeile = useRef(0);
  useEffect(() => {
    if (!protokoll) {
      letzteKlickZeile.current = 0;
      return;
    }
    if (takt.sichtbar > letzteKlickZeile.current) {
      letzteKlickZeile.current = takt.sichtbar;
      if (takt.sichtbar > 0) spieleNsTon("protokoll_klick");
    }
  }, [protokoll, takt.sichtbar]);

  if (!lobbyCode) {
    return (
      <main className="nstv" ref={rootRef} aria-label={s("Nullstunde")}>
        <div className="nstv__bg" aria-hidden="true" />
        <div className="nstv__warte">
          <p className="nstv__kicker">{s("HAUSBOARD · NULLSTUNDE")}</p>
          <h1 className="nstv__wartetitel">{s("Nullstunde")}</h1>
          <p className="nstv__wartetext">{s("Die Lobby wird geöffnet.")}</p>
          <button type="button" className="nstv__btn nstv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
            {s("Neue Runde")}
          </button>
        </div>
      </main>
    );
  }

  if (!sicht) {
    return (
      <main className="nstv" ref={rootRef} aria-label={s("Nullstunde")}>
        <div className="nstv__bg" aria-hidden="true" />
        {ended ? (
          <div className="nstv__warte" data-nullstunde-ende>
            <p className="nstv__kicker">{s("HAUSBOARD · NULLSTUNDE")}</p>
            <h1 className="nstv__wartetitel">{s("Runde beendet")}</h1>
            <p className="nstv__wartetext">{s("Der Code gilt nicht mehr.")}</p>
            <div className="nstv__warteaktionen">
              <button type="button" className="nstv__btn nstv__btn--gold" disabled={busy} onClick={() => void neueRunde()}>
                {s("Neue Runde")}
              </button>
              <Link href="/tv/spiele" className="nstv__btn">
                {s("TV-Spiele")}
              </Link>
            </div>
            {error ? (
              <p className="nstv__fehler" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="nstv__warte">
            <p className="nstv__kicker">{s("HAUSBOARD · NULLSTUNDE")}</p>
            <h1 className="nstv__wartetitel">{s("Nullstunde")}</h1>
            <p className="nstv__wartetext">{s("Die Runde wird geladen.")}</p>
          </div>
        )}
      </main>
    );
  }

  const kopfteil = (
    <button
      type="button"
      className="nstv__ton"
      onClick={tonUmschalten}
      aria-pressed={!stumm}
      data-nstv-ton
      data-stumm={stumm ? "1" : "0"}
    >
      {s(stumm ? "Ton aus" : "Ton an")}
    </button>
  );

  // ---------------------------------------------------------------- LOBBY
  if (sicht.status === "LOBBY") {
    const settings = sicht.settings;
    const spieler = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);
    const frei = Math.max(0, MAX_SPIELER - spieler.length);
    const startBereit = spieler.length >= 3 && spieler.length <= MAX_SPIELER;
    const qrText = `${origin}/verbinden?code=${lobbyCode}`;
    const setze = (
      schwierigkeit: NullstundeSchwierigkeit,
      edition: NullstundeEdition,
      tarnHinweis: boolean = settings.tarnHinweis,
    ) => {
      if (
        schwierigkeit === settings.schwierigkeit &&
        edition === settings.edition &&
        tarnHinweis === settings.tarnHinweis
      ) {
        return;
      }
      void tvAction({ type: "SET_SETTINGS", schwierigkeit, edition, tarnHinweis });
    };
    const regelText = s(
      settings.schwierigkeit === "ESKALATION"
        ? "5 Zylinder · 2:00 · 2 Sicherungen · Reihenfolge-Pflicht · 1 Lockdown je Spieler"
        : "4 Zylinder · 2:30 · 3 Sicherungen · 1 Lockdown je Spieler",
    );
    const sabotage = s(spieler.length >= 6 ? "2 Saboteure" : "1 Saboteur");
    return (
      <main className="nstv" ref={rootRef} aria-label={s("Nullstunde Lobby")} data-nullstunde-status="LOBBY">
        <div className="nstv__bg nstv__bg--menue" aria-hidden="true" />
        <div className="nstv__lobby">
          <section className="nstv__lobbylinks">
            <p className="nstv__kicker">{s("HAUSBOARD · NULLSTUNDE")}</p>
            <h1 className="nstv__titelgross">{s("NULLSTUNDE")}</h1>
            <span className="nstv__strich" aria-hidden="true" />
            <p className="nstv__claim">{s("Ein Tresor. Ein Code. Einer von euch will ihn nicht öffnen.")}</p>

            <div className="nstv__codepanel">
              <div>
                <p className="nstv__codelabel">{s("Runden-Code")}</p>
                <p className="nstv__code" data-nullstunde-code data-nstv-code="">
                  {lobbyCode}
                </p>
                <p className="nstv__codeurl">{s("Auf hausnsu.de/verbinden eingeben")}</p>
              </div>
              <div className="nstv__qr">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/qr?text=${encodeURIComponent(qrText)}`} alt={s("QR-Code zu {x}", { x: qrText })} />
              </div>
            </div>

            <div className="nstv__tarnzeile" role="group" aria-label={s("Tarn-Hinweis")}>
              <p className="nstv__einstellabel">{s("Tarn-Hinweis")}</p>
              <div className="nstv__segmente nstv__segmente--tarn">
                <button
                  type="button"
                  className={`nstv__segment${settings.tarnHinweis ? " is-aktiv" : ""}`}
                  aria-pressed={settings.tarnHinweis}
                  disabled={busy}
                  data-nstv-tarn="an"
                  onClick={() => setze(settings.schwierigkeit, settings.edition, true)}
                >
                  {s("An")}
                </button>
                <button
                  type="button"
                  className={`nstv__segment${!settings.tarnHinweis ? " is-aktiv" : ""}`}
                  aria-pressed={!settings.tarnHinweis}
                  disabled={busy}
                  data-nstv-tarn="aus"
                  onClick={() => setze(settings.schwierigkeit, settings.edition, false)}
                >
                  {s("Aus")}
                </button>
              </div>
            </div>

            {settings.tarnHinweis ? (
              <p className="nstv__tarntext" data-nstv-tarn-text>
                {s(NULLSTUNDE_TARN_TEXT)}
              </p>
            ) : null}
          </section>

          <section className="nstv__lobbyrechts">
            <div className="nstv__spielerbox">
              <div className="nstv__boxkopf">
                <h2>{s("Spieler")}</h2>
                <p>
                  {s("{n} von {m} · {x}", { n: spieler.length, m: MAX_SPIELER, x: spieler.length >= 3 ? sabotage : s("ab 3 Spielern") })}
                </p>
              </div>
              <div className="nstv__sitze">
                {spieler.map((s) => (
                  <div key={s.id} className="nstv__sitz is-voll" data-nstv-spieler={s.id}>
                    <span className="nstv__sitzzeichen">
                      <AbzeichenSymbol size={28} />
                    </span>
                    <span className="nstv__sitzname">{s.name}</span>
                  </div>
                ))}
                {Array.from({ length: frei }, (_, i) => (
                  <div key={`frei-${i}`} className="nstv__sitz is-frei">
                    <span className="nstv__sitzleer" aria-hidden="true" />
                    <span className="nstv__sitzname">{s("Frei")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="nstv__einstellungen">
              <div className="nstv__einstellung" role="group" aria-label={s("Schwierigkeit")}>
                <p className="nstv__einstellabel">{s("Schwierigkeit")}</p>
                <div className="nstv__segmente">
                  <button
                    type="button"
                    className={`nstv__segment${settings.schwierigkeit === "STANDARD" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.schwierigkeit === "STANDARD"}
                    disabled={busy}
                    data-nstv-schwierigkeit="STANDARD"
                    onClick={() => setze("STANDARD", settings.edition)}
                  >
                    {s("Standard")}
                  </button>
                  <button
                    type="button"
                    className={`nstv__segment${settings.schwierigkeit === "ESKALATION" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.schwierigkeit === "ESKALATION"}
                    disabled={busy}
                    data-nstv-schwierigkeit="ESKALATION"
                    onClick={() => setze("ESKALATION", settings.edition)}
                  >
                    {s("Eskalation")}
                  </button>
                </div>
              </div>
              <div className="nstv__einstellung" role="group" aria-label={s("Edition")}>
                <p className="nstv__einstellabel">{s("Edition")}</p>
                <div className="nstv__segmente">
                  <button
                    type="button"
                    className={`nstv__segment${settings.edition === "STANDARD" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "STANDARD"}
                    disabled={busy}
                    data-nstv-edition="STANDARD"
                    onClick={() => setze(settings.schwierigkeit, "STANDARD")}
                  >
                    {s("Standard")}
                  </button>
                  <button
                    type="button"
                    className={`nstv__segment${settings.edition === "TRINK" ? " is-aktiv" : ""}`}
                    aria-pressed={settings.edition === "TRINK"}
                    disabled={busy}
                    data-nstv-edition="TRINK"
                    onClick={() => setze(settings.schwierigkeit, "TRINK")}
                  >
                    {s("Trink")}
                  </button>
                </div>
              </div>
            </div>

            <p className="nstv__regeln" data-nstv-regeln>
              {regelText}
            </p>

            {error ? (
              <p className="nstv__fehler" role="alert">
                {error}
              </p>
            ) : null}

            <div className="nstv__lobbyaktionen">
              <button
                type="button"
                className="nstv__btn nstv__btn--gold nstv__btn--gross"
                disabled={busy || !startBereit}
                data-nstv-start
                onClick={() => void tvAction({ type: "START" })}
              >
                {s("Runde starten")}
              </button>
              <div className="nstv__nebenaktionen">
                <button type="button" className="nstv__btn" disabled={busy} data-nstv-neue-runde onClick={() => void neueRunde()}>
                  {s("Neue Runde")}
                </button>
                <button type="button" className="nstv__btn" disabled={busy} data-nstv-close onClick={() => void lobbySchliessen()}>
                  {s("Lobby schließen")}
                </button>
                {kopfteil}
              </div>
              <p className="nstv__hinweis" data-start-hinweis>
                {startBereit
                  ? s("Alle am Tisch verbinden ihr Handy. Der TV leitet die Runde.")
                  : s("Mindestens drei Spieler verbinden ihr Handy.")}
              </p>
            </div>
          </section>
        </div>
        <SpielBuehne spiel="nullstunde" zustand="IDLE" impuls={nsImpuls} />
      </main>
    );
  }

  const spielerListe: NullstundeSpielerOeffentlich[] = [...sicht.spieler].sort((a, b) => a.sitz - b.sitz);

  // ------------------------------------------------------------ PROTOKOLL
  if (sicht.status === "ENDE" && protokoll) {
    const seitenStart = takt.seite * PROTOKOLL_SEITE;
    const zeilen = protokollAlle.slice(seitenStart, seitenStart + takt.zeilenAufSeite);
    const fertig = takt.sichtbar >= protokollAlle.length;
    return (
      <main className="nstv" ref={rootRef} aria-label={s("Nullstunde Protokoll")} data-nullstunde-status="ENDE">
        <div className="nstv__bg nstv__bg--dunkel" aria-hidden="true" />
        <div className="nstv__protokoll" data-nullstunde-protokoll>
          <header className="nstv__protokollkopf">
            <div>
              <p className="nstv__kicker">{s("HAUSBOARD · NULLSTUNDE · PROTOKOLL")}</p>
              <h1 className="nstv__protokolltitel" data-nullstunde-ausgang={protokoll.ausgang}>
                {s(protokoll.ausgang === "LOYALISTEN_SIEG" ? "Loyalisten-Sieg" : "Saboteur-Sieg")}
              </h1>
            </div>
            <p className="nstv__protokollmeta">
              {s("Runde {n} · {t} · {e} · Seite {p} von {q}", {
                n: sicht.runde,
                t: protokoll.dauerMs > 0 ? `${Math.round(protokoll.dauerMs / 1000)} s` : "0 s",
                e: `${protokoll.eingaben.length} ${s(protokoll.eingaben.length === 1 ? "Eingabe" : "Eingaben")}`,
                p: takt.seite + 1,
                q: takt.seiten,
              })}
            </p>
            <div className="nstv__protokollrechts">
              <button
                type="button"
                className="nstv__btn nstv__btn--gold nstv__btn--gross"
                disabled={busy || !fertig}
                data-nullstunde-nochmal
                onClick={() => void tvAction({ type: "NOCHMAL" })}
              >
                {s("Nochmal")}
              </button>
              {kopfteil}
            </div>
          </header>

          <ol className="nstv__zeilen" data-nullstunde-zeilen data-seite={takt.seite + 1}>
            {zeilen.map((zeile, index) => {
              const nummer = seitenStart + index;
              return (
                <li
                  key={zeile.id}
                  className={`nstv__zeile nstv__zeile--${zeile.art.toLowerCase()}${reduziert ? " is-ruhig" : ""}`}
                  data-nullstunde-linie={nummer + 1}
                  data-art={zeile.art}
                  {...(zeile.rolle ? { "data-rolle": zeile.rolle } : {})}
                  {...(zeile.spielerId ? { "data-spieler": zeile.spielerId } : {})}
                >
                  {zeile.text}
                </li>
              );
            })}
          </ol>

          <footer className="nstv__protokollfuss">
            <p className="nstv__protokollhinweis">
              {s(fertig
                ? "Neue Rollen, neuer Code. Der Schluck-Zähler bleibt."
                : "Das Protokoll wird Zeile für Zeile aufgedeckt.")}
            </p>
            <div className="nstv__nebenaktionen">
              <button type="button" className="nstv__btn" disabled={busy} data-nstv-neue-runde onClick={() => void neueRunde()}>
                {s("Neue Runde")}
              </button>
              <Link href="/tv/spiele" className="nstv__btn">
                {s("TV-Spiele")}
              </Link>
            </div>
          </footer>
          {error ? (
            <p className="nstv__fehler nstv__fehler--protokoll" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <SpielBuehne spiel="nullstunde" zustand="IDLE" />
      </main>
    );
  }

  // --------------------------------------------------------------- SPIEL
  const w = sicht.wirkung;
  const alarm = Boolean(w && w.art === "FALSCH" && jetzt - w.bei < 1600 && !reduziert);
  const lockdownAktiv = sicht.phase === "LOCKDOWN_VOTE";
  const entscheidet = Boolean(
    sicht.lockdown?.ergebnis &&
      sicht.lockdown.aktiv === false &&
      sicht.ereignisse.length > 0 &&
      jetzt - sicht.ereignisse[sicht.ereignisse.length - 1].bei < 4000,
  );
  const entlarvt = sicht.lockdown?.ergebnis?.art === "ENTLARVT";
  const letztes = s([...sicht.ereignisse].reverse().find((e) => e.text)?.text ?? "Die Runde beginnt.");
  const naechsteZeile = (() => {
    if (sicht.phase === "DOSSIER_DEAL") return s("Dossiers werden verteilt.");
    if (lockdownAktiv) return s("Lockdown von {x}. Der Timer friert ein.", { x: sicht.lockdown?.ausgeloestVonName ?? "?" });
    if (sicht.phase === "TRESOR_ACTIVE") return s("Wer übernimmt? Am Handy Eingabe übernehmen drücken.");
    return letztes;
  })();
  const zugriffRestS = sicht.zugriff ? Math.max(0, Math.ceil((sicht.zugriff.bis - jetzt) / 1000)) : null;
  const phaseLabel: Record<NullstundePhase, string> = {
    DOSSIER_DEAL: s("Dossier"),
    TRESOR_ACTIVE: s("Tresor"),
    LOCKDOWN_VOTE: s("Lockdown"),
    PROTOKOLL_REVEAL: s("Protokoll"),
  };
  const kritisch = restMs <= 10_000 && sicht.phase === "TRESOR_ACTIVE";

  return (
    <main
      className={`nstv nstv--spiel${kritisch && !reduziert ? " is-kritisch" : ""}`}
      ref={rootRef}
      aria-label={s("Nullstunde")}
      data-nullstunde-status="RUNNING"
      data-nullstunde-phase={sicht.phase ?? ""}
      data-nullstunde-runde={sicht.runde}
    >
      <div className="nstv__bg nstv__bg--dunkel" aria-hidden="true" />
      <header className="nstv__kopf">
        <div className="nstv__marke">
          <RissSymbol size={44} />
          <div>
            <p className="nstv__kicker">HAUSBOARD</p>
            <h1 className="nstv__titel">{s("NULLSTUNDE")}</h1>
          </div>
        </div>
        <p className="nstv__meta">
          {s("Runde {n}", { n: sicht.runde })} · {phaseLabel[sicht.phase ?? "TRESOR_ACTIVE"]} ·{" "}
          {sicht.settings.schwierigkeit === "ESKALATION" ? s("Eskalation") : s("Standard")}
          {sicht.settings.edition === "TRINK" ? ` · ${s("Trink")}` : ""} · {s("Code")} <span data-nullstunde-code>{lobbyCode}</span>
        </p>
        <div className="nstv__uhrblock">
          <div className="nstv__uhrtext">
            <span className="nstv__uhrlabel">{s(lockdownAktiv ? "Eingefroren" : "Restzeit")}</span>
            <span
              className={`nstv__uhr${kritisch ? " is-kritisch" : ""}${lockdownAktiv ? " is-froren" : ""}`}
              data-nullstunde-timer
              aria-live="off"
            >
              {zeitText(sicht.phase === "DOSSIER_DEAL" ? restMs : restMs)}
            </span>
          </div>
          {kopfteil}
        </div>
      </header>

      {sicht.phase === "DOSSIER_DEAL" ? (
        <section className="nstv__dossier" data-nullstunde-dossier>
          <div className="nstv__dossierlinks">
            <p className="nstv__kicker">{s("Dossier-Ausgabe")}</p>
            <h2 className="nstv__dossiertitel">{s("Dossiers werden verteilt")}</h2>
            <p className="nstv__dossiertext">
              {s("Haltet das Dossier am Handy gedrückt. Jeder sieht nur seine Rolle und seinen Hinweis. Der Tresor startet in {n} s.", {
                n: Math.ceil(restMs / 1000),
              })}
            </p>
            <div className="nstv__dossierbalken" aria-hidden="true">
              <span style={{ width: `${Math.max(0, Math.min(100, (restMs / 10_000) * 100))}%` }} />
            </div>
          </div>
          <div className="nstv__karten">
            <figure className="nstv__karte">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/kulissen/nullstunde/nullstunde-karte-loyalist.jpg" alt={s("Kartenrücken Loyalist")} />
              <figcaption>{s("Loyalist · ein Hinweis")}</figcaption>
            </figure>
            <figure className="nstv__karte nstv__karte--saboteur">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/kulissen/nullstunde/nullstunde-karte-saboteur.jpg" alt={s("Kartenrücken Saboteur")} />
              <figcaption>{s("Saboteur · geheimer Auftrag")}</figcaption>
            </figure>
          </div>
        </section>
      ) : (
        <div className="nstv__spiel">
          <div className="nstv__buehnebereich">
            <NullstundeTresor
              zylinder={sicht.zylinderAnzahl}
              aufgedeckt={sicht.aufgedeckt}
              zylinderAufgedeckt={sicht.zylinderAufgedeckt}
              sicherungen={sicht.sicherungen}
              sicherungenMax={sicht.sicherungenMax}
              alarm={alarm}
              lockdown={lockdownAktiv}
              offen={false}
              entlarvt={false}
              verloren={false}
              zugriffName={lockdownAktiv ? null : sicht.zugriff?.name ?? null}
              zugriffRestS={lockdownAktiv ? null : zugriffRestS}
              reduziert={reduziert}
            >
              <LockdownSymbol size={30} />
              <span data-nullstunde-ticker>{naechsteZeile}</span>
            </NullstundeTresor>
            {lockdownAktiv ? (
              <div className="nstv__abstimmung" role="status" data-nullstunde-abstimmung>
                <p className="nstv__abstimmungkicker">
                  <LockdownSymbol size={34} /> {s("LOCKDOWN")}
                </p>
                <p className="nstv__abstimmungtitel">
                  {s("{x} hat den Lockdown ausgelöst.", { x: sicht.lockdown?.ausgeloestVonName ?? "?" })}
                </p>
                <p className="nstv__abstimmungstext">
                  {s("Geheime Abstimmung am Handy. {n} von {m} nötigen Stimmen sind abgegeben.", {
                    n: sicht.lockdown?.stimmenAbgegeben ?? 0,
                    m: sicht.lockdown?.stimmenNoetig ?? 1,
                  })}
                </p>
                <p className="nstv__abstimmungzeit" data-nullstunde-abstimmungszeit>
                  {s("Abstimmung endet in {n} s", {
                    n: Math.max(0, Math.ceil((sicht.lockdown?.endetAt ? sicht.lockdown.endetAt - jetzt : 0) / 1000)),
                  })}
                </p>
              </div>
            ) : null}
            {entscheidet && sicht.lockdown?.ergebnis && !lockdownAktiv && sicht.lockdown.ergebnis.art !== "ENTLARVT" ? (
              <div className="nstv__entscheid" role="status" data-nullstunde-entscheid>
                <LockdownSymbol size={34} />
                <span>
                  {sicht.lockdown.ergebnis.art === "GESPERRT"
                    ? s("{x} ist unschuldig und gibt nicht mehr ein.", {
                        x: spielerListe.find((p) => p.id === (sicht.lockdown!.ergebnis as { zielId: string }).zielId)?.name ?? s("Unschuldig"),
                      })
                    : sicht.lockdown.ergebnis.art === "GLEICHSTAND"
                      ? s("Gleichstand im Lockdown. Niemand wird gesperrt.")
                      : s("Keine Mehrheit im Lockdown. Niemand wird gesperrt.")}
                </span>
              </div>
            ) : null}
          </div>

          <aside className="nstv__seite" aria-label={s("Spieler")}>
            <ul className="nstv__spielerliste">
              {spielerListe.map((p) => {
                const gibt = sicht.zugriff?.spielerId === p.id && !lockdownAktiv;
                const waehler = lockdownAktiv && sicht.lockdown?.waehlerIds.includes(p.id);
                return (
                  <li
                    key={p.id}
                    className={`nstv__spieler${gibt ? " is-aktiv" : ""}${p.gesperrt ? " is-gesperrt" : ""}${!p.verbunden ? " is-weg" : ""}`}
                    data-nstv-spieler={p.id}
                    data-gesperrt={p.gesperrt ? "1" : "0"}
                  >
                    <span className="nstv__spielerzeichen">
                      {p.gesperrt ? <RissSymbol size={30} /> : gibt ? <EingabeSchlossSymbol size={30} /> : <AbzeichenSymbol size={30} />}
                    </span>
                    <div className="nstv__spielertext">
                      <p className="nstv__spielername">
                        <span>{p.name}</span>
                        {gibt ? <span className="nstv__status is-aktiv">{s("gibt ein")}</span> : null}
                        {p.gesperrt ? <span className="nstv__status is-gesperrt">{s("gesperrt")}</span> : null}
                        {!p.verbunden ? <span className="nstv__status">{s("getrennt")}</span> : null}
                        {waehler ? <span className="nstv__status">{s("hat gewählt")}</span> : null}
                      </p>
                      {sicht.settings.edition === "TRINK" ? (
                        <p className="nstv__spielerzeile" data-nstv-schlucke={p.id}>
                          {p.schluckeGesamt} {s(p.schluckeGesamt === 1 ? "Schluck" : "Schlucke")}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="nstv__seitenhinweis">
              <LockdownSymbol size={28} /> {s("Lockdown: {n} Spieler können auslösen.", { n: spielerListe.filter((p) => p.verbunden).length })}
            </p>
          </aside>
        </div>
      )}

      {error ? (
        <p className="nstv__fehler nstv__fehler--spiel" role="alert">
          {error}
        </p>
      ) : null}
      <SpielBuehne
        spiel="nullstunde"
        zustand={sicht.phase === "TRESOR_ACTIVE" ? "AKTION" : "AKTIV_BEREIT"}
        ticken={kritisch}
        impuls={nsImpuls}
        sieg={sicht.phase === "PROTOKOLL_REVEAL"}
      />
    </main>
  );
}
