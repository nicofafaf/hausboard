"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import {
  baueZugSequenz,
  zaehlwert,
  zahlungsAnteil,
  zugFrame,
} from "@/lib/familieparty/zug-sequenz";

/**
 * Die sichtbare Zug-Sequenz am TV.
 *
 * Sie liest nur den Serverzustand (Wurf, Weg, Feldwirkung) und spielt daraus
 * Würfel, Feldschritt, Zählwerk und Feldwirkung. Ein Klick bricht ab und
 * springt zum Ergebnis. Jeder Zug läuft einmal pro Tab.
 */
const gestartet = new Map<string, number>();

export default function ZugSequenz({
  fp,
  code,
  name,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  name: string;
}) {
  const move = fp.lastMove;
  const roll = fp.lastRoll;
  const seq = useMemo(
    () =>
      move && roll && move.playerId === roll.playerId
        ? baueZugSequenz({
            playerId: move.playerId,
            die: roll.die,
            from: move.from,
            path: move.path,
          })
        : null,
    [move, roll],
  );

  const [ms, setMs] = useState(0);
  const [laeuft, setLaeuft] = useState(false);
  // Ein Zug läuft einmal je Tab. Der Start liegt im Modul, damit ein neuer
  // Montage-Lauf (StrictMode) und ein erneutes Einhängen fortsetzen statt
  // neu zu beginnen oder zu verwerfen.
  const seqKey = seq?.key ?? null;
  const seqRef = useRef(seq);
  seqRef.current = seq;

  useEffect(() => {
    const aktuell = seqRef.current;
    if (!seqKey || !aktuell) {
      setLaeuft(false);
      return;
    }
    const storeKey = `fp-zug:${code}:${seqKey}`;
    let start = gestartet.get(storeKey);
    if (start === undefined) {
      let schonGesehen = false;
      try {
        schonGesehen = window.sessionStorage.getItem(storeKey) === "1";
      } catch {
        // Ohne Speicher zählt nur der Modulstart.
      }
      if (schonGesehen) {
        setLaeuft(false);
        return;
      }
      if (gestartet.size > 60) gestartet.clear();
      start = performance.now();
      gestartet.set(storeKey, start);
    }
    if (performance.now() - start >= aktuell.dauerMs) {
      setLaeuft(false);
      return;
    }
    setLaeuft(true);
    let raf = 0;
    const tick = () => {
      const time = performance.now() - start!;
      setMs(time);
      if (time < aktuell.dauerMs) {
        raf = requestAnimationFrame(tick);
      } else {
        try {
          window.sessionStorage.setItem(storeKey, "1");
        } catch {
          // Ohne Speicher läuft die Folge beim nächsten Laden noch einmal.
        }
        setLaeuft(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seqKey, code]);

  if (!seq || !laeuft) return null;

  const frame = zugFrame(seq, ms);
  const playerId = seq.playerId;
  const coins = fp.coins[playerId] ?? 0;
  const delta = fp.lastField?.coinDelta ?? 0;
  const anteil = zahlungsAnteil(seq, ms);
  const gezeigt = zaehlwert(coins - delta, delta, anteil);
  const card = fp.lastField?.card ?? null;
  const skip = () => setLaeuft(false);

  return (
    <section
      className={`fp-zug fp-zug--${frame.phase}`}
      role="button"
      tabIndex={0}
      aria-label={`Zug von ${name}: Würfel ${frame.die ?? "?"}, ${seq.schritte} Felder. Klick überspringt die Sequenz.`}
      onClick={skip}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        skip();
      }}
    >
      <div className={`fp-zug__die${frame.phase === "wurf" ? " is-rolling" : ""}`}>
        <span className="fp-zug__dienumber">{frame.die ?? "?"}</span>
        <span className="fp-zug__dielabel">Würfel</span>
      </div>
      <div className="fp-zug__mid">
        <p className="fp-zug__name">
          {name} zieht <strong>{seq.schritte}</strong> {seq.schritte === 1 ? "Feld" : "Felder"}
        </p>
        <ol className="fp-zug__steps" aria-hidden>
          {seq.path.map((node, index) => (
            <li key={`${node}-${index}`} className={index < frame.schritt ? "is-done" : ""} />
          ))}
        </ol>
        {card && (frame.phase === "feld" || frame.phase === "zahlung") ? (
          <p className="fp-zug__card">
            <span>Karte</span> <strong>{card.title}</strong> · {card.text}
          </p>
        ) : null}
      </div>
      <div className={`fp-zug__coins${delta !== 0 ? " is-changing" : ""}`}>
        <span className="fp-zug__coinvalue">{gezeigt}</span>
        <span className="fp-zug__coinlabel">
          {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : "±0"} Taler
        </span>
      </div>
    </section>
  );
}
