"use client";

/**
 * Runde BU: ein Ablauf, der am TV immer weiterläuft.
 *
 * Rundenstart und Rundenwechsel zeigen feste, kurze Einblendungen. Jede hat
 * eine feste Dauer und wird für die Messung in `__bu` festgehalten.
 */

import { useEffect, useRef, useState } from "react";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";
import { Z03Rundenstart } from "../zustand/Z03Rundenstart";

type Messung = { name: string; start: number; end: number };

function messen(name: string, start: number, end: number) {
  const g = globalThis as unknown as { __bu?: Messung[] };
  g.__bu = g.__bu ?? [];
  g.__bu.push({ name, start, end });
}

function ruhig(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function gesamtSchluessel(keys: PublicFamiliePartyState["keys"][string] | undefined): number {
  if (!keys) return 0;
  return Object.values(keys).reduce((sum, wert) => sum + wert, 0);
}

/** Rangliste: Schlüssel vor Position vor Taler. */
export function rangliste(room: PublicRoom, fp: PublicFamiliePartyState) {
  return room.players
    .map((player) => ({
      id: player.id,
      name: player.name,
      schluessel: gesamtSchluessel(fp.keys[player.id]),
      position: fp.positions[player.id] ?? 0,
      taler: fp.coins[player.id] ?? 0,
    }))
    .sort(
      (a, b) =>
        b.schluessel - a.schluessel || b.position - a.position || b.taler - a.taler,
    );
}

/** Rundenstart: Runde, wer dran ist, was zählt. */
export function Rundenstart({
  room,
  fp,
  gesperrt = false,
  erzwinge = false,
  onEnde,
}: {
  room: PublicRoom;
  fp: PublicFamiliePartyState;
  gesperrt?: boolean;
  erzwinge?: boolean;
  onEnde?: () => void;
}) {
  const [sichtbar, setSichtbar] = useState(false);
  const letzteRunde = useRef(fp.round);
  const start = useRef(0);

  useEffect(() => {
    if (fp.minigame || gesperrt) return;
    const neu =
      fp.round !== letzteRunde.current ||
      (fp.turnId !== null && fp.round === 1 && letzteRunde.current === 1);
    if (!neu) return;
    letzteRunde.current = fp.round;
    if (ruhig()) return;
    start.current = performance.now();
    setSichtbar(true);
    const timer = window.setTimeout(() => {
      setSichtbar(false);
      messen("rundenstart", start.current, performance.now());
      start.current = 0;
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [fp.round, fp.turnId, fp.minigame, gesperrt]);

  useEffect(() => {
    if (!erzwinge || ruhig()) return;
    setSichtbar(true);
    const timer = window.setTimeout(() => {
      setSichtbar(false);
      onEnde?.();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [erzwinge, onEnde]);

  if (!sichtbar || ruhig()) return null;
  const feld = fp.board?.fields.find(
    (eintrag) => eintrag.index === (fp.turnId ? (fp.positions[fp.turnId] ?? 0) : 0),
  );
  const viertel = fp.board?.quarters.find((eintrag) => eintrag.id === feld?.quarter);
  return (
    <div className="fp-uebergang fp-uebergang--start fp-uebergang--karte" role="status" aria-live="polite">
      <Z03Rundenstart
        runde={fp.round}
        gesamt={fp.totalRounds}
        viertel={viertel?.name ?? "Neckarsulm"}
        viertelId={viertel?.id}
        hinweis={
          fp.round >= fp.totalRounds
            ? "Letzte Runde. Danach das Finale."
            : `${fp.turnName ?? "Niemand"} ist dran · Schlüssel, Position und Taler zählen.`
        }
      />
    </div>
  );
}

/** Rundenwechsel: Zwischenstand als Rangliste. */
export function Zwischenstand({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const [stand, setStand] = useState<{ runde: number; rows: ReturnType<typeof rangliste> } | null>(
    null,
  );
  const letzte = useRef(fp.round);
  const start = useRef(0);

  useEffect(() => {
    if (fp.round <= letzte.current) return;
    const alt = letzte.current;
    letzte.current = fp.round;
    if (ruhig()) return;
    start.current = performance.now();
    setStand({ runde: alt, rows: rangliste(room, fp) });
    const timer = window.setTimeout(() => {
      setStand(null);
      messen("zwischenstand", start.current, performance.now());
      start.current = 0;
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [fp.round, room, fp]);

  if (!stand || ruhig()) return null;
  return (
    <div className="fp-uebergang fp-uebergang--runde" role="status" aria-live="polite">
      <p className="fp-uebergang__kicker">Runde {stand.runde} vorbei · Zwischenstand</p>
      <ol className="fp-uebergang__liste">
        {stand.rows.map((row, index) => (
          <li key={row.id}>
            <span>{index + 1}.</span>
            <strong>{row.name}</strong>
            <span>{row.schluessel} Schlüssel</span>
            <span>Position {row.position}</span>
            <span>{row.taler} Taler</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Ergebnis-Tafel nach jedem Minispiel: Platzierung, Leistung und Taler.
 * Sie steht mindestens vier Sekunden, danach folgt „Nächste Person“, erst
 * dann darf die Rundenstart-Ansage kommen.
 */
export function MinispielErgebnis({
  fp,
  naechsteName,
  onPhase,
}: {
  fp: PublicFamiliePartyState;
  naechsteName: string | null;
  onPhase: (phase: "tafel" | "wechsel" | null) => void;
}) {
  const mg = fp.minigame;
  const [stand, setStand] = useState<{
    titel: string;
    rows: { platz: number; name: string; leistung: string; taler: number }[];
    loesung: string;
  } | null>(null);
  const [wechsel, setWechsel] = useState(false);
  const letzte = useRef<string | null>(null);

  useEffect(() => {
    if (mg?.status !== "ergebnis" || !mg.result || letzte.current === mg.id) return;
    letzte.current = mg.id;
    const tvSpieler = mg.tv?.players ?? [];
    setStand({
      titel: mg.title,
      rows: mg.result.ranking.map((row, index) => ({
        platz: index + 1,
        name: row.name,
        leistung:
          tvSpieler.find((spieler) => spieler.playerId === row.playerId)?.value ??
          tvSpieler.find((spieler) => spieler.playerId === row.playerId)?.status ??
          "",
        taler: row.award,
      })),
      loesung: mg.result.solution ?? "",
    });
    setWechsel(false);
    onPhase("tafel");
    const t1 = window.setTimeout(() => {
      setWechsel(true);
      onPhase("wechsel");
    }, 4200);
    const t2 = window.setTimeout(() => {
      setStand(null);
      setWechsel(false);
      onPhase(null);
    }, 5800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [mg?.id, mg?.status, onPhase]);

  if (!stand) return null;

  if (wechsel) {
    return (
      <div className="fp-ergebnis fp-ergebnis--wechsel" role="status" aria-live="polite">
        <p className="fp-ergebnis__kicker">Nächste Person</p>
        <p className="fp-ergebnis__titel">{naechsteName ?? "Jemand"}</p>
        <p className="fp-ergebnis__fuss">Gleich beginnt die Ansage.</p>
      </div>
    );
  }

  return (
    <section className="fp-ergebnis" aria-label="Minispiel-Ergebnis" role="status" aria-live="polite">
      <header className="fp-ergebnis__kopf">
        <p className="fp-ergebnis__kicker">Minispiel vorbei</p>
        <h2 className="fp-ergebnis__titel">{stand.titel}</h2>
        {stand.loesung ? <p className="fp-ergebnis__fuss">{stand.loesung}</p> : null}
      </header>
      <ol className="fp-ergebnis__liste">
        {stand.rows.map((row) => (
          <li key={row.platz} className={`fp-ergebnis__zeile${row.platz === 1 ? " is-erste" : ""}`}>
            <span className="fp-ergebnis__platz">{row.platz}.</span>
            <strong className="fp-ergebnis__name">{row.name}</strong>
            <span className="fp-ergebnis__leistung">{row.leistung}</span>
            <span className="fp-ergebnis__taler">+{row.taler} Taler</span>
          </li>
        ))}
      </ol>
      <p className="fp-ergebnis__fuss">Gleich: nächste Person.</p>
    </section>
  );
}
