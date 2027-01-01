import { drawDuelAction } from "@/lib/wochenpack/duelActions";
import { duelResultText, type DuelCard } from "@/lib/wochenpack/duel";
import type { CookDuelView } from "@/lib/wochenpack/duelStore";
import { BOXES, STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { Icon, Karte, PrimaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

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
      <Karte as="div" className="kduell__card is-empty">
        <span className="kduell__side">Karte {side.toUpperCase()}</span>
        <strong className="kduell__cardname">Noch keine Karte</strong>
      </Karte>
    );
  }
  if (hidden) {
    return (
      <Karte as="div" className={`kduell__card is-hidden${winner ? " is-winner" : ""}`}>
        <span className="kduell__side">Karte {side.toUpperCase()}</span>
        <div className="kduell__back" aria-label={`Karte von ${name} verdeckt`}>
          <span className="kduell__backmark"><Icon name="plate" size={28} /></span>
          <strong>{drawn ? "Gezogen" : "Wartet"}</strong>
          <small>{drawn ? "Die Karte bleibt verdeckt." : "Noch nicht gezogen."}</small>
        </div>
      </Karte>
    );
  }
  const stage = STAGE_BY_ID[card.stage];
  return (
    <Karte
      as="div"
      className={`kduell__card is-open${winner ? " is-winner" : ""}`}
      style={{ "--stage": stage.color } as React.CSSProperties}
    >
      <span className="kduell__side">Karte {side.toUpperCase()}</span>
      <span className="kduell__stage">{stage.word}</span>
      <strong className="kduell__cardname">{card.name}</strong>
      <span className="kduell__time">
        <Icon name="clock" size={18} /> {card.timeMinutes === null ? "Zeit offen" : `${card.timeMinutes} Min.`}
      </span>
    </Karte>
  );
}

export default function KochDuell({
  duel,
  viewerId,
  canDraw,
  mode = "phone",
}: {
  duel: CookDuelView | null;
  viewerId: string | null;
  canDraw: boolean;
  mode?: "phone" | "tv";
}) {
  const s = sFuer(useSprache());
  if (!duel) {
    return (
      <section className={`kduell kduell--${mode} is-empty`} aria-label="Koch-Duell">
        <Karte className="kduell__empty">
          <p className="kduell__kicker">
            <Icon name="plate" size={20} /> Koch-Duell
          </p>
          <h2><Icon name="info" size={24} /> {s("Noch kein Duell.")}</h2>
          <p>{s("Zwei Familienmitglieder wählen eine Kiste und ziehen je eine Karte.")}</p>
        </Karte>
      </section>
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

  return (
    <section
      className={`kduell kduell--${mode}${done ? " is-done" : " is-live"}`}
      aria-label="Koch-Duell"
      data-duel-status={duel.status}
    >
      <header className="kduell__head">
        <div>
          <p className="kduell__kicker"><Icon name="plate" size={20} /> Koch-Duell</p>
          <h2 className="kduell__title">
            {duel.playerAName} gegen {duel.playerBName}
          </h2>
        </div>
        <span className="kduell__box"><Icon name="chest" size={20} /> {box?.label ?? "Kiste"}</span>
      </header>

      <div className="kduell__players">
        <Karte as="article" className="kduell__player">
          <div className="kduell__playertop">
            <span className="kduell__letter">A</span>
            <h3>{duel.playerAName}</h3>
          </div>
          <SideCard
            card={duel.cardA}
            drawn={aDrawn}
            hidden={!done}
            side="a"
            name={duel.playerAName}
            winner={done && duel.winnerId === duel.playerAId}
          />
          {canADraw ? (
            <form action={drawDuelAction} className="kduell__draw">
              <input type="hidden" name="duelId" value={duel.id} />
              <input type="hidden" name="playerId" value={duel.playerAId} />
              <PrimaerKnopf type="submit">
                <Icon name="play" size={18} /> Für {duel.playerAName} ziehen
              </PrimaerKnopf>
            </form>
          ) : (
            <p className="kduell__hint">
              {duel.status === "done"
                ? "Karte aufgedeckt."
                : duel.status === "ready"
                  ? canDraw
                    ? `Wartet, bis ${duel.playerAName} zieht.`
                    : "Zuschauen"
                  : aDrawn
                    ? "Karte liegt verdeckt."
                    : "Noch nicht gezogen."}
            </p>
          )}
        </Karte>

        <div className="kduell__vs" aria-hidden>
          gegen
        </div>

        <Karte as="article" className="kduell__player">
          <div className="kduell__playertop">
            <span className="kduell__letter">B</span>
            <h3>{duel.playerBName}</h3>
          </div>
          <SideCard
            card={duel.cardB}
            drawn={bDrawn}
            hidden={!done}
            side="b"
            name={duel.playerBName}
            winner={done && duel.winnerId === duel.playerBId}
          />
          {canBDraw ? (
            <form action={drawDuelAction} className="kduell__draw">
              <input type="hidden" name="duelId" value={duel.id} />
              <input type="hidden" name="playerId" value={duel.playerBId} />
              <PrimaerKnopf type="submit">
                <Icon name="play" size={18} /> Für {duel.playerBName} ziehen
              </PrimaerKnopf>
            </form>
          ) : (
            <p className="kduell__hint">
              {duel.status === "ready"
                ? "Erst zieht A."
                : duel.status === "a"
                  ? canDraw
                    ? `Jetzt zieht ${duel.playerBName}.`
                    : "Zuschauen"
                  : bDrawn
                    ? "Karte aufgedeckt."
                    : "Noch nicht gezogen."}
            </p>
          )}
        </Karte>
      </div>

      {done ? (
        <Karte as="div" className="kduell__result" role="status">
          <p className="kduell__resultkicker"><Icon name="trophy" size={20} /> Ergebnis</p>
          <strong>{result}</strong>
          <p>
            Höhere Stufe gewinnt. Bei gleicher Stufe entscheidet die kürzere
            Kochzeit. Kein Taler im Einsatz.
          </p>
        </Karte>
      ) : (
        <p className="kduell__wait">
          {duel.status === "ready"
            ? "Beide Karten sind verdeckt. Nach dem zweiten Zug werden sie zusammen aufgedeckt."
            : "Eine Karte ist gezogen. Die zweite Person zieht jetzt."}
        </p>
      )}
    </section>
  );
}
