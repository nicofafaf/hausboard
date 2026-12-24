"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { familiepartyHandCardAction } from "@/lib/gameActions";
import FpFigur from "@/components/familieparty/FpFigur";
import {
  handkarte,
  handkartenBild,
  handkartenSperrgrund,
  type Handkarte,
} from "@/lib/familieparty/handkarten";

interface Props {
  code: string;
  meId: string;
  cards: string[];
  players: { id: string; name: string }[];
  coins: number;
  phase: string;
  myTurn: boolean;
  busy: boolean;
  blockedReason: string | null;
  /** Nur die Dev-Route ersetzt die Anmeldung; im Spiel läuft die echte Action. */
  handAction?: (input: {
    code: string;
    cardId: string;
    targetId: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Die eigenen drei Aktionskarten am Handy.
 *
 * Tippen wählt eine Karte, Tippen auf das Ziel spielt sie aus. Eine gesperrte
 * Karte bleibt sichtbar und nennt den Grund. Der Server prüft erneut; ein
 * abgelehnter Zug erscheint als Hinweis, nicht als Absturz.
 */
export default function HandkartenLeiste({
  code,
  meId,
  cards,
  players,
  coins,
  phase,
  myTurn,
  busy,
  blockedReason,
  handAction = familiepartyHandCardAction,
}: Props) {
  const router = useRouter();
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const andere = players.filter((player) => player.id !== meId);
  const karten = cards
    .map((id) => handkarte(id))
    .filter((karte): karte is Handkarte => Boolean(karte));
  const zielKarte = gewaehlt ? handkarte(gewaehlt) : null;

  function spielen(karte: Handkarte, targetId: string | null) {
    startTransition(async () => {
      const result = await handAction({
        code,
        cardId: karte.id,
        targetId,
      });
      if (!result.ok) {
        setFehler(result.error ?? "Die Karte geht gerade nicht.");
        setGewaehlt(null);
        return;
      }
      setFehler(null);
      setGewaehlt(null);
      router.refresh();
    });
  }

  return (
    <section
      className="fp-hand"
      aria-label="Deine Kartenhand"
      aria-busy={pending}
      data-handkarten={karten.length}
    >
      <div className="fp-hand__kopf">
        <p className="fp-pad__kicker">Deine Kartenhand</p>
        <span className="fp-hand__zaehler">
          {karten.length} von 3
        </span>
      </div>

      {fehler ? (
        <p className="fp-hand__fehler" role="alert">
          {fehler}
        </p>
      ) : null}

      {karten.length === 0 ? (
        <p className="fp-hand__leer">Keine Karte auf der Hand. Am Rundenende ziehst du nach.</p>
      ) : (
        <ul className="fp-hand__liste">
          {karten.map((karte) => {
            const grund = handkartenSperrgrund(karte, {
              myTurn,
              phase,
              busy,
              blockedReason,
              coins,
              anderePersonen: andere.length,
            });
            return (
              <li key={karte.id} className="fp-hand__eintrag">
                <button
                  type="button"
                  className={`fp-hand__karte${gewaehlt === karte.id ? " is-selected" : ""}${
                    grund ? " is-locked" : ""
                  }`}
                  onClick={() => {
                    if (pending) return;
                    if (grund) {
                      setFehler(grund);
                      return;
                    }
                    setFehler(null);
                    setGewaehlt(karte.id);
                  }}
                  aria-disabled={Boolean(grund) || pending}
                  aria-label={`${karte.name}: ${karte.effect}${karte.kosten ? ` Kosten ${karte.kosten} Taler.` : ""}${
                    grund ? ` Gesperrt: ${grund}` : ""
                  }`}
                >
                  <img
                    className="fp-hand__bild"
                    src={handkartenBild(karte.id)}
                    alt=""
                    width={64}
                    height={85}
                  />
                  <span className="fp-hand__name">{karte.name}</span>
                  {karte.kosten > 0 ? (
                    <span className="fp-hand__kosten">{karte.kosten} Taler</span>
                  ) : null}
                  <span className="fp-hand__wirkung">{karte.effect}</span>
                  <span className="fp-hand__zeit">
                    {karte.zeit === "vorwurf" ? "vor dem Wurf" : "nach dem Wurf"}
                  </span>
                  {grund ? <span className="fp-hand__grund">{grund}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {zielKarte ? (
        <div className="fp-hand__ziele" aria-live="polite">
          <p className="fp-hand__ziel-kicker">Ziel für {zielKarte.name}</p>
          <div className="fp-hand__ziel-liste">
            {zielKarte.ziel === "person" ? (
              andere.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  className="fp-hand__ziel"
                  onClick={() => spielen(zielKarte, player.id)}
                  disabled={pending}
                >
                  <FpFigur name={player.name} seed={player.id} size={20} />
                  {player.name}
                </button>
              ))
            ) : (
              <button
                type="button"
                className="fp-hand__ziel"
                onClick={() => spielen(zielKarte, zielKarte.ziel === "selbst" ? meId : null)}
                disabled={pending}
              >
                {zielKarte.ziel === "selbst" ? "Du selbst" : "Alle anderen"}
              </button>
            )}
            <button
              type="button"
              className="btn btn--quiet fp-hand__abbrechen"
              onClick={() => setGewaehlt(null)}
              disabled={pending}
            >
              Abbrechen
            </button>
          </div>
          <p className="fp-hand__ziel-hint">
            {pending ? "Wird geprüft …" : "Der Server prüft die Karte."}
          </p>
        </div>
      ) : null}
    </section>
  );
}
