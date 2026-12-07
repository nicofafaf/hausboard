"use client";

import Link from "next/link";
import {
  familiepartyFieldAction,
  familiepartyFreeRollAction,
  familiepartyRollAction,
  restartGameRoomAction,
} from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import type { FamiliePartyKeys } from "@/lib/games/types";

interface Props {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
}

function keyText(keys: FamiliePartyKeys | undefined): string {
  const value = keys ?? { haus: 0, golden: 0, rostig: 0 };
  return `${value.haus} Haus · ${value.golden} golden · ${value.rostig} rostig`;
}

function total(keys: FamiliePartyKeys | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

/** Handy-Controller: eine Aktion, ein Feld, ein klarer Status. */
export default function FamiliePartyPad({ room, meId, isHost, code }: Props) {
  const fp = room.familieparty;
  if (!fp) return <p className="gamepad__hint">Die Stadtkarte wird geladen …</p>;

  const me = room.players.find((player) => player.id === meId) ?? null;
  if (!me) return <p className="gamepad__hint">Du bist nicht in dieser Runde.</p>;
  const myTurn = fp.turnId === meId;
  const myKeys = fp.keys[meId];
  const myPosition = fp.positions[meId] ?? 0;
  const myField = fp.currentField;
  const myFieldNumber = myPosition + 1;

  if (room.phase === "finale") {
    return (
      <div className="gamepad__body fp-pad">
        <p className="gamepad__meta">Finale · Schleuse Horkheim</p>
        <h2 className="fp-pad__title">
          {fp.winnerNames.length > 0
            ? `${fp.winnerNames.join(" & ")} ${fp.winnerNames.length === 1 ? "gewinnt" : "gewinnen"}`
            : "Diesmal ohne Sieger"}
        </h2>
        <p className="gamepad__hint" role="status" aria-live="polite">
          {fp.winnerNames.length > 0
            ? "Die Schlüssel sind in der Schleuse. Nochmal? Die Gastgeber-Person startet eine neue Runde."
            : "Die Runde ist vorbei. Beim nächsten Mal klappt es."}
        </p>
        <div className="fp-pad__own" aria-label="Dein Stand">
          <span>{total(myKeys)} Schlüssel</span>
          <span>{fp.coins[meId] ?? 0} Taler</span>
          <span>Feld {myFieldNumber}</span>
        </div>
        <ol className="gamepad__ranking">
          {room.ranking.map((row, index) => (
            <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
              <span className="gamepad__rank">{index + 1}.</span>
              <span>{row.name}</span>
              <strong>{row.label}</strong>
            </li>
          ))}
        </ol>
        {isHost ? (
          <form action={restartGameRoomAction}>
            <input type="hidden" name="code" value={code} />
            <button type="submit" className="btn gamepad__primary">
              Nochmal
            </button>
          </form>
        ) : (
          <p className="gamepad__hint">Warte auf „Nochmal“ von der Gastgeber-Person …</p>
        )}
        <Link className="btn btn--quiet" href="/bereich/spiele">
          Zurück zur Konsole
        </Link>
      </div>
    );
  }

  const fieldPanel = fp.lastField ? (
    <div className="fp-pad__field" key={`${fp.lastField.fieldId}-${room.round}-${fp.turnId}`}>
      <p className="gamepad__hint">
        {fp.lastField.kind === "key" ? "Schlüsselfeld" : "Feld"} · {fp.lastField.name}
      </p>
      <p className="fp-pad__field-text">{fp.lastField.text}</p>
      {fp.lastField.reward ? (
        <p className="fp-pad__reward" role="status" aria-live="polite">
          {fp.lastField.reward}
          {fp.lastField.doubled ? " · letzte Runde zählt doppelt" : ""}
        </p>
      ) : null}
      {fp.lastField.shortcut ? (
        <p className="gamepad__hint">Abkürzung: {fp.lastField.shortcut}</p>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="gamepad__body fp-pad">
      <div className="fp-pad__top">
        <p className="gamepad__meta">
          Runde {fp.round} von {fp.totalRounds} · {fp.modeLabel}
        </p>
        <p className="fp-pad__coins">{fp.coins[meId] ?? 0} Taler</p>
      </div>

      <div className="fp-pad__own" aria-label="Dein Stand">
        <span>{total(myKeys)} Schlüssel</span>
        <span>Feld {myFieldNumber} von 20</span>
      </div>
      <p className="fp-pad__keys">{keyText(myKeys)}</p>

      {room.phase === "wurf" ? (
        <>
          <p className="fp-pad__status" role="status" aria-live="polite">
            {myTurn
              ? `Du bist dran. ${myField?.name ?? "Stadtkarte"} wartet.`
              : `Warte auf ${fp.turnName ?? "die nächste Person"}.`}
          </p>
          {myTurn ? (
            <>
              <form action={familiepartyRollAction} className="fp-pad__roll">
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="btn gamepad__primary fp-pad__roll-button">
                  <span aria-hidden>🎲</span>
                  Würfeln
                </button>
              </form>
              {fp.freeRollAvailable ? (
                <form action={familiepartyFreeRollAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <button type="submit" className="btn btn--quiet fp-pad__free-button">
                    Gratiswurf · einmal pro Partie
                  </button>
                </form>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {room.phase === "feld" ? (
        <>
          <p className="fp-pad__status" role="status" aria-live="polite">
            {myTurn
              ? "Dein Feld ist ausgelöst. Bestätige und gib den Zug weiter."
              : `Warte auf ${fp.turnName ?? "die andere Person"} am Feld.`}
          </p>
          {fieldPanel}
          {myTurn ? (
            <form action={familiepartyFieldAction} className="fp-pad__next">
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn gamepad__primary">
                Weiter
              </button>
            </form>
          ) : null}
        </>
      ) : null}

      {room.phase === "wurf" && fp.lastField ? fieldPanel : null}

      <p className="gamepad__hint">
        {fp.lastRoundDouble && fp.round >= fp.totalRounds
          ? "Letzte Runde: Schlüssel zählen doppelt."
          : fp.lastRoundDouble
            ? "Die letzte Runde zählt doppelt."
            : "Wer führt, trägt die Laterne. Verfolger bekommen bei 1 oder 2 Aufwind."}
      </p>
      {fp.drinks ? (
        <p className="gamepad__hint">Trinkspiel ist freiwillig. Wasser zählt immer, niemand fällt raus.</p>
      ) : null}

      <ol className="gamepad__scores" aria-label="Live-Rangliste">
        {room.ranking.map((row) => (
          <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
            <span>{row.name}</span>
            <span>{row.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
