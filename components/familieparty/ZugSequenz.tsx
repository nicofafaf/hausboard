"use client";

import { useEffect, useMemo, useRef } from "react";
import { Icon } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { zahlungsAnteil, zaehlwert } from "@/lib/familieparty/zug-sequenz";
import { useZugLauf } from "./useZugLauf";
import { useKlangTakt } from "./useFeedback";

/**
 * Die sichtbare Zug-Sequenz am TV.
 *
 * Sie liest nur den Serverzustand (Wurf, Weg, Feldwirkung) und spielt daraus
 * Würfel, Feldschritt, Zählwerk und Feldwirkung. Start und Ende kommen vom
 * Server; hier gibt es keinen Klick zum Überspringen. Den Takt teilt sie mit
 * dem 3D-Brett – und mit dem Klang: `useKlangTakt` liest dieselben
 * Millisekunden.
 */
export default function ZugSequenz({
  fp,
  code,
  name,
  ton,
  bewegung,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  name: string;
  ton: boolean;
  bewegung: boolean;
}) {
  const s = sFuer(useSprache());
  const { seq, frame, ms, laeuft, msLive } = useZugLauf(fp, code);
  const feld = fp.lastField;
  const feldKlang = useMemo(
    () =>
      feld
        ? {
            kind: feld.kind,
            coinDelta: feld.coinDelta,
            keyDelta: feld.keyDelta,
            cardTitle: feld.card?.title ?? null,
          }
        : null,
    [feld],
  );
  useKlangTakt({ an: ton, seq, laeuft, feld: feldKlang, msLive });

  // Runde BF: jede Phase mit Zeitstempel festhalten, damit die Dauer messbar ist.
  const phaseRef = useRef<{ phase: string; at: number } | null>(null);
  useEffect(() => {
    if (!frame) return;
    const g = globalThis as unknown as { __bf?: { name: string; start: number; end: number }[] };
    g.__bf = g.__bf ?? [];
    const jetzt = performance.now();
    const alt = phaseRef.current;
    if (!alt || alt.phase !== frame.phase) {
      if (alt) g.__bf.push({ name: `zug-${alt.phase}`, start: alt.at, end: jetzt });
      phaseRef.current = { phase: frame.phase, at: jetzt };
    }
    if (frame.phase === "fertig" && alt) {
      g.__bf.push({ name: "zug-fertig", start: alt.at, end: jetzt });
      phaseRef.current = null;
    }
  }, [frame]);

  if (!seq || !laeuft || !frame) return null;

  const playerId = seq.playerId;
  const coins = fp.coins[playerId] ?? 0;
  const delta = fp.lastField?.coinDelta ?? 0;
  const anteil = zahlungsAnteil(seq, ms);
  const gezeigt = zaehlwert(coins - delta, delta, anteil);
  const card = fp.lastField?.card ?? null;
  const zahlt = frame.phase === "zahlung" || frame.phase === "feld";
  const fliegend = bewegung && delta > 0 && zahlt ? Math.min(5, delta) : 0;
  const landet = delta !== 0 && frame.phase === "zahlung";

  return (
    <section
      className={`fp-zug fp-zug--${frame.phase}${bewegung ? "" : " is-still"}`}
      aria-label={s(`Zug von ${name}: Würfel ${frame.die ?? "?"}, ${seq.schritte} Felder.`)}
    >
      <div className={`fp-zug__die${frame.phase === "wurf" ? " is-rolling" : ""}`}>
        <span className="fp-zug__dienumber">{frame.die ?? "?"}</span>
        <span className="fp-zug__dielabel">{s("Würfel")}</span>
      </div>
      <div className="fp-zug__mid">
        <p className="fp-zug__name">
          {name} {s("zieht")} <strong>{seq.schritte}</strong> {s(seq.schritte === 1 ? "Feld" : "Felder")}
        </p>
        <ol className="fp-zug__steps" aria-hidden>
          {seq.path.map((node, index) => (
            <li key={`${node}-${index}`} className={index < frame.schritt ? "is-done" : ""} />
          ))}
        </ol>
        {card && (frame.phase === "feld" || frame.phase === "zahlung") ? (
          <p
            key={`${card.id}-${seq.key}`}
            className={`fp-zug__card${bewegung ? " is-flip" : ""}`}
          >
            <span>{s("Karte")}</span> <strong>{card.title}</strong> · {card.text}
          </p>
        ) : null}
      </div>
      <div
        className={`fp-zug__coins${delta !== 0 && zahlt ? " is-changing" : ""}${delta < 0 && zahlt ? " is-loss" : ""}${landet ? " is-land" : ""}`}
      >
        {zahlt && delta > 0 ? (
          <span key={`ring-${seq.key}`} className="fp-zug__ring" aria-hidden />
        ) : null}
        {fliegend > 0
          ? Array.from({ length: fliegend }, (_, index) => (
              <span
                key={index}
                className="fp-zug__fly"
                aria-hidden
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <Icon name="coin" size={18} />
              </span>
            ))
          : null}
        <span className="fp-zug__coinvalue">{gezeigt}</span>
        <span className="fp-zug__coinlabel">
          {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : "±0"} {s("Ruhm")}
        </span>
      </div>
    </section>
  );
}
