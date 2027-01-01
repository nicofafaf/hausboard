"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { familiepartyHandCardAction } from "@/lib/gameActions";
import FpFigur from "@/components/familieparty/FpFigur";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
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
  const s = sFuer(useSprache());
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
        setFehler(s(result.error ?? "Die Karte geht gerade nicht."));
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
      aria-label={s("Deine Kartenhand")}
      aria-busy={pending}
      data-handkarten={karten.length}
    >
      <div className="fp-hand__kopf">
        <p className="fp-pad__kicker">{s("Deine Kartenhand")}</p>
        <span className="fp-hand__zaehler">
          {s("{n} von 3", { n: karten.length })}
        </span>
      </div>

      {fehler ? (
        <p className="fp-hand__fehler" role="alert">
          {fehler}
        </p>
      ) : null}

      {karten.length === 0 ? (
        <p className="fp-hand__leer">{s("Keine Karte auf der Hand. Am Rundenende ziehst du nach.")}</p>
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
                  aria-label={s("{name}: {effect}{kosten}{grund}", {
                    name: s(karte.name),
                    effect: s(karte.effect),
                    kosten: karte.kosten ? s(" Kosten {n} Ruhm.", { n: karte.kosten }) : "",
                    grund: grund ? s(" Gesperrt: {x}", { x: s(grund) }) : "",
                  })}
                >
                  <img
                    className="fp-hand__bild"
                    src={handkartenBild(karte.id)}
                    alt=""
                    width={64}
                    height={85}
                  />
                  <span className="fp-hand__name">{s(karte.name)}</span>
                  {karte.kosten > 0 ? (
                    <span className="fp-hand__kosten">{s("{n} Ruhm", { n: karte.kosten })}</span>
                  ) : null}
                  <span className="fp-hand__wirkung">{s(karte.effect)}</span>
                  <span className="fp-hand__zeit">
                    {s(karte.zeit === "vorwurf" ? "vor dem Wurf" : "nach dem Wurf")}
                  </span>
                  {grund ? <span className="fp-hand__grund">{s(grund)}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {zielKarte ? (
        <div className="fp-hand__ziele" aria-live="polite">
          <p className="fp-hand__ziel-kicker">{s("Ziel für {x}", { x: s(zielKarte.name) })}</p>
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
                {s(zielKarte.ziel === "selbst" ? "Du selbst" : "Alle anderen")}
              </button>
            )}
            <button
              type="button"
              className="btn btn--quiet fp-hand__abbrechen"
              onClick={() => setGewaehlt(null)}
              disabled={pending}
            >
              {s("Abbrechen")}
            </button>
          </div>
          <p className="fp-hand__ziel-hint">
            {s(pending ? "Wird geprüft …" : "Der Server prüft die Karte.")}
          </p>
        </div>
      ) : null}
    </section>
  );
}
