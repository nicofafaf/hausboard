"use client";

/**
 * Runde BU: ein Ablauf, der am TV immer weiterläuft.
 *
 * Rundenstart und Rundenwechsel zeigen feste, kurze Einblendungen. Jede hat
 * eine feste Dauer und wird für die Messung in `__bu` festgehalten.
 */

import { useEffect, useRef, useState } from "react";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";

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
export function Rundenstart({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const [sichtbar, setSichtbar] = useState(false);
  const letzteRunde = useRef(fp.round);
  const start = useRef(0);

  useEffect(() => {
    if (fp.minigame) return;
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
  }, [fp.round, fp.turnId, fp.minigame]);

  if (!sichtbar || ruhig()) return null;
  return (
    <div className="fp-uebergang fp-uebergang--start" role="status" aria-live="polite">
      <p className="fp-uebergang__kicker">Runde {fp.round} von {fp.totalRounds}</p>
      <p className="fp-uebergang__titel">{fp.turnName ?? "Niemand"} ist dran</p>
      <p className="fp-uebergang__spieler">
        Diese Runde zählt: Schlüssel, Position und Taler.
      </p>
      {fp.round >= fp.totalRounds ? (
        <p className="fp-uebergang__change">Letzte Runde. Danach das Finale.</p>
      ) : null}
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
