"use client";

import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { zahlungsAnteil, zaehlwert } from "@/lib/familieparty/zug-sequenz";
import { useZugLauf } from "./useZugLauf";

/**
 * Die sichtbare Zug-Sequenz am TV.
 *
 * Sie liest nur den Serverzustand (Wurf, Weg, Feldwirkung) und spielt daraus
 * Würfel, Feldschritt, Zählwerk und Feldwirkung. Ein Klick bricht ab und
 * springt zum Ergebnis. Den Takt teilt sie mit dem 3D-Brett.
 */
export default function ZugSequenz({
  fp,
  code,
  name,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  name: string;
}) {
  const { seq, frame, ms, laeuft, skip } = useZugLauf(fp, code);

  if (!seq || !laeuft || !frame) return null;

  const playerId = seq.playerId;
  const coins = fp.coins[playerId] ?? 0;
  const delta = fp.lastField?.coinDelta ?? 0;
  const anteil = zahlungsAnteil(seq, ms);
  const gezeigt = zaehlwert(coins - delta, delta, anteil);
  const card = fp.lastField?.card ?? null;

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
