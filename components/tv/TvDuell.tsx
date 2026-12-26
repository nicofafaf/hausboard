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
  if (!card) {
    return (
      <div className="tvdu__dish is-empty">
        <span className="tvdu__side">Karte {side.toUpperCase()}</span>
        <strong className="tvdu__dishname">Noch keine Karte</strong>
      </div>
    );
  }
  if (hidden) {
    return (
      <div className={winner ? "tvdu__dish is-hidden is-winner" : "tvdu__dish is-hidden"}>
        <span className="tvdu__side">Karte {side.toUpperCase()}</span>
        <div className="tvdu__back" aria-label={`Karte von ${name} verdeckt`}>
          <span className="tvdu__backmark" aria-hidden="true">
            HB
          </span>
          <strong>{drawn ? "Gezogen" : "Wartet"}</strong>
          <small>{drawn ? "Die Karte bleibt verdeckt." : "Noch nicht gezogen."}</small>
        </div>
      </div>
    );
  }
  const stage = STAGE_BY_ID[card.stage];
  return (
    <div className={winner ? "tvdu__dish is-open is-winner" : "tvdu__dish is-open"}>
      <span className="tvdu__side">Karte {side.toUpperCase()}</span>
      <span className="tvdu__stage">{stage.word}</span>
      <strong className="tvdu__dishname">{card.name}</strong>
      <span className="tvdu__time">
        {card.timeMinutes === null ? "Zeit offen" : `${card.timeMinutes} Min.`}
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
        titel="Koch-Duell"
        status="Noch kein Duell."
        feld="Kein Duell"
        bg="/art/keyart/start/essen-duell-detail.jpg"
        ariaLabel="Koch-Duell am TV"
        stageLabel="Koch-Duell"
      >
        <section
          ref={emptyRef}
          tabIndex={-1}
          className="tvdu__empty"
          data-tvdu-empty
          aria-label="Noch kein Duell"
        >
          <p className="tvdu__emptykicker">Koch-Duell</p>
          <h2 className="tvdu__emptytitle">Noch kein Duell.</h2>
          <p className="tvdu__emptytext">
            Zwei Familienmitglieder wählen eine Kiste und ziehen je eine Karte.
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
    ? `${duel.playerAName} gegen ${duel.playerBName} · ${result}`
    : duel.status === "ready"
      ? `${duel.playerAName} gegen ${duel.playerBName} · beide Karten verdeckt.`
      : `${duel.playerAName} gegen ${duel.playerBName} · eine Karte liegt.`;
  const feld = `${box?.label ?? "Kiste"} · Zuschauen`;

  const hintA =
    duel.status === "done"
      ? "Karte aufgedeckt."
      : duel.status === "ready"
        ? canDraw
          ? `Wartet, bis ${duel.playerAName} zieht.`
          : "Zuschauen"
        : aDrawn
          ? "Karte liegt verdeckt."
          : "Noch nicht gezogen.";
  const hintB =
    duel.status === "ready"
      ? "Erst zieht A."
      : duel.status === "a"
        ? canDraw
          ? `Jetzt zieht ${duel.playerBName}.`
          : "Zuschauen"
        : bDrawn
          ? "Karte aufgedeckt."
          : "Noch nicht gezogen.";
  const waitText =
    duel.status === "ready"
      ? "Beide Karten sind verdeckt. Nach dem zweiten Zug werden sie zusammen aufgedeckt."
      : "Eine Karte ist gezogen. Die zweite Person zieht jetzt.";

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
            aria-label={`Karte A, ${duel.playerAName}`}
            onFocus={() => setAktiv(0)}
            onClick={() => setAktiv(0)}
          >
            <div className="tvdu__playertop">
              <span className="tvdu__letter" aria-hidden="true">
                A
              </span>
              <h2 className="tvdu__playername">{duel.playerAName}</h2>
              {done && duel.winnerId === duel.playerAId ? (
                <span className="tvdu__win">Gewinner</span>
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
            aria-label={`Karte B, ${duel.playerBName}`}
            onFocus={() => setAktiv(1)}
            onClick={() => setAktiv(1)}
          >
            <div className="tvdu__playertop">
              <span className="tvdu__letter" aria-hidden="true">
                B
              </span>
              <h2 className="tvdu__playername">{duel.playerBName}</h2>
              {done && duel.winnerId === duel.playerBId ? (
                <span className="tvdu__win">Gewinner</span>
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
              <p className="tvdu__resultkicker">Ergebnis</p>
              <strong className="tvdu__resulttext">{result}</strong>
            </div>
            <p className="tvdu__resultnote">
              Höhere Stufe gewinnt. Bei gleicher Stufe entscheidet die kürzere Kochzeit. Kein Taler im Einsatz.
            </p>
          </div>
        ) : (
          <p className="tvdu__wait">{waitText}</p>
        )}
      </div>
    </TvKeyart>
  );
}
