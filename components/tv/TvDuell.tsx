"use client";

/**
 * Koch-Duell am TV (/tv/essen/duell) im Keyart-Muster: vollflächiges Essen-
 * Keyart, Kopf mit Wortzeichen und Uhr, links Datum, großer Serifentitel,
 * Messingstrich, Status und ruhiges Feld. Unten zwei Spielerkarten mit
 * Goldfokus (Pfeiltasten wechseln), verdeckte oder offene Karten, Hinweise je
 * Stand und das Ergebnis wie bisher. Am TV wird nur zugeschaut; gezogen wird
 * am Handy. Esc und Backspace führen über TvBackMemory zurück.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BOXES, STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { duelResultText, type DuelCard } from "@/lib/wochenpack/duel";
import type { CookDuelView } from "@/lib/wochenpack/duelStore";
import TvKeyart from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-duell-keyart.css";

function SideCard({
  card,
  drawn,
  hidden,
  side,
  name,
  winner,
}: {
  card: DuelCard | null;
  drawn: boolean;
  hidden: boolean;
  side: "a" | "b";
  name: string;
  winner: boolean;
}) {
  const s = sFuer(useSprache());
  if (!card) {
    return (
      <div className="tvdu__dish is-empty">
        <span className="tvdu__side">{s("Karte {x}", { x: side.toUpperCase() })}</span>
        <strong className="tvdu__dishname">{s("Noch keine Karte")}</strong>
      </div>
    );
  }
  if (hidden) {
    return (
      <div className={winner ? "tvdu__dish is-hidden is-winner" : "tvdu__dish is-hidden"}>
        <span className="tvdu__side">{s("Karte {x}", { x: side.toUpperCase() })}</span>
        <div className="tvdu__back" aria-label={s("Karte von {name} verdeckt", { name })}>
          <span className="tvdu__backmark" aria-hidden="true">
            HB
          </span>
          <strong>{drawn ? s("Gezogen") : s("Wartet")}</strong>
          <small>{drawn ? s("Die Karte bleibt verdeckt.") : s("Noch nicht gezogen.")}</small>
        </div>
      </div>
    );
  }
  const stage = STAGE_BY_ID[card.stage];
  return (
    <div className={winner ? "tvdu__dish is-open is-winner" : "tvdu__dish is-open"}>
      <span className="tvdu__side">{s("Karte {x}", { x: side.toUpperCase() })}</span>
      <span className="tvdu__stage">{s(stage.word)}</span>
      <strong className="tvdu__dishname">{card.name}</strong>
      <span className="tvdu__time">
        {card.timeMinutes === null ? s("Zeit offen") : s("{n} Min.", { n: card.timeMinutes })}
      </span>
    </div>
  );
}

export default function TvDuell({
  duel,
  viewerId = null,
  canDraw = false,
}: {
  duel: CookDuelView | null;
  viewerId?: string | null;
  canDraw?: boolean;
}) {
  const s = sFuer(useSprache());
  const [aktiv, setAktiv] = useState(0);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const emptyRef = useRef<HTMLElement | null>(null);
  const initialFocus = useRef(false);

  useEffect(() => {
    if (initialFocus.current) return;
    initialFocus.current = true;
    if (duel) cardRefs.current[0]?.focus({ preventScroll: true });
    else emptyRef.current?.focus({ preventScroll: true });
  }, [duel]);

  if (!duel) {
    return (
      <TvKeyart
        page="duell"
        titel={s("Koch-Duell")}
        status={s("Noch kein Duell.")}
        feld={s("Kein Duell")}
        bg="/art/keyart/start/essen-duell-detail.jpg"
        ariaLabel={s("Koch-Duell am TV")}
        stageLabel={s("Koch-Duell")}
      >
        <section
          ref={emptyRef}
          tabIndex={-1}
          className="tvdu__empty"
          data-tvdu-empty
          aria-label={s("Noch kein Duell.")}
        >
          <p className="tvdu__emptykicker">{s("Koch-Duell")}</p>
          <h2 className="tvdu__emptytitle">{s("Noch kein Duell.")}</h2>
          <p className="tvdu__emptytext">
            {s("Zwei Familienmitglieder wählen eine Kiste und ziehen je eine Karte.")}
          </p>
        </section>
      </TvKeyart>
    );
  }

  const box = BOXES.find((entry) => entry.id === duel.boxId);
  const done = duel.status === "done";
  const aDrawn = duel.status === "a" || done;
  const bDrawn = done;
  const result = duelResultText({
    outcome: duel.outcome,
    playerAName: duel.playerAName,
    playerBName: duel.playerBName,
  });
  const canADraw = canDraw && duel.status === "ready" && viewerId === duel.playerAId;
  const canBDraw = canDraw && duel.status === "a" && viewerId === duel.playerBId;

  const status = done
    ? s("{a} gegen {b} · {r}", { a: duel.playerAName, b: duel.playerBName, r: result })
    : duel.status === "ready"
      ? s("{a} gegen {b} · beide Karten verdeckt.", { a: duel.playerAName, b: duel.playerBName })
      : s("{a} gegen {b} · eine Karte liegt.", { a: duel.playerAName, b: duel.playerBName });
  const feld = s("{box} · Zuschauen", { box: box?.label ?? s("Kiste") });

  const hintA =
    duel.status === "done"
      ? s("Karte aufgedeckt.")
      : duel.status === "ready"
        ? canDraw
          ? s("Wartet, bis {x} zieht.", { x: duel.playerAName })
          : s("Zuschauen")
        : aDrawn
          ? s("Karte liegt verdeckt.")
          : s("Noch nicht gezogen.");
  const hintB =
    duel.status === "ready"
      ? s("Erst zieht A.")
      : duel.status === "a"
        ? canDraw
          ? s("Jetzt zieht {x}.", { x: duel.playerBName })
          : s("Zuschauen")
        : bDrawn
          ? s("Karte aufgedeckt.")
          : s("Noch nicht gezogen.");
  const waitText =
    duel.status === "ready"
      ? s("Beide Karten sind verdeckt. Nach dem zweiten Zug werden sie zusammen aufgedeckt.")
      : s("Eine Karte ist gezogen. Die zweite Person zieht jetzt.");

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const nextIndex = aktiv === 0 ? 1 : 0;
      setAktiv(nextIndex);
      cardRefs.current[nextIndex]?.focus({ preventScroll: true });
    }
  }

  return (
    <TvKeyart
      page="duell"
      titel="Koch-Duell"
      status={status}
      feld={feld}
      bg="/art/keyart/start/essen-duell-detail.jpg"
      aktiv={aktiv === 0 ? "a" : "b"}
      ariaLabel="Koch-Duell am TV"
      stageLabel="Koch-Duell"
      onKeyDown={beiTaste}
    >
      <div className="tvdu" data-tvdu-status={duel.status}>
        <div className="tvdu__players">
          <article
            ref={(el) => {
              cardRefs.current[0] = el;
            }}
            tabIndex={0}
            className={`tvka-card tvdu__player${aktiv === 0 ? " is-active" : ""}${
              done && duel.winnerId === duel.playerAId ? " is-winner" : ""
            }`}
            data-tvka-card="a"
            data-tvdu-card="a"
            data-active={aktiv === 0 ? "true" : "false"}
            aria-label={s("Karte A, {name}", { name: duel.playerAName })}
            onFocus={() => setAktiv(0)}
            onClick={() => setAktiv(0)}
          >
            <div className="tvdu__playertop">
              <span className="tvdu__letter" aria-hidden="true">
                A
              </span>
              <h2 className="tvdu__playername">{duel.playerAName}</h2>
              {done && duel.winnerId === duel.playerAId ? (
                <span className="tvdu__win">{s("Gewinner")}</span>
              ) : null}
            </div>
            <SideCard
              card={duel.cardA}
              drawn={aDrawn}
              hidden={!done}
              side="a"
              name={duel.playerAName}
              winner={done && duel.winnerId === duel.playerAId}
            />
            {canADraw ? null : <p className="tvdu__hint">{hintA}</p>}
          </article>

          <span className="tvdu__vs" aria-hidden="true">
            gegen
          </span>

          <article
            ref={(el) => {
              cardRefs.current[1] = el;
            }}
            tabIndex={0}
            className={`tvka-card tvdu__player${aktiv === 1 ? " is-active" : ""}${
              done && duel.winnerId === duel.playerBId ? " is-winner" : ""
            }`}
            data-tvka-card="b"
            data-tvdu-card="b"
            data-active={aktiv === 1 ? "true" : "false"}
            aria-label={s("Karte B, {name}", { name: duel.playerBName })}
            onFocus={() => setAktiv(1)}
            onClick={() => setAktiv(1)}
          >
            <div className="tvdu__playertop">
              <span className="tvdu__letter" aria-hidden="true">
                B
              </span>
              <h2 className="tvdu__playername">{duel.playerBName}</h2>
              {done && duel.winnerId === duel.playerBId ? (
                <span className="tvdu__win">{s("Gewinner")}</span>
              ) : null}
            </div>
            <SideCard
              card={duel.cardB}
              drawn={bDrawn}
              hidden={!done}
              side="b"
              name={duel.playerBName}
              winner={done && duel.winnerId === duel.playerBId}
            />
            {canBDraw ? null : <p className="tvdu__hint">{hintB}</p>}
          </article>
        </div>

        {done ? (
          <div className="tvdu__result" role="status" data-tvdu-result>
            <div className="tvdu__resulthead">
              <p className="tvdu__resultkicker">{s("Ergebnis")}</p>
              <strong className="tvdu__resulttext">{result}</strong>
            </div>
            <p className="tvdu__resultnote">
              Höhere Stufe gewinnt. Bei gleicher Stufe entscheidet die kürzere Kochzeit. Kein Ruhm im Einsatz.
            </p>
          </div>
        ) : (
          <p className="tvdu__wait">{waitText}</p>
        )}
      </div>
    </TvKeyart>
  );
}
