"use client";

import { useEffect, useRef } from "react";
import type { PublicFamiliePartyMinigame } from "@/lib/games/engine";
import type { FamilyMinigameRaceTv } from "@/lib/familieparty/minigames/types";
import { raceKeyInput, type RacePattern } from "@/lib/familieparty/minigames/race";
import { familiepartyTvRaceInputAction, familiepartyTvSeatAction } from "@/lib/gameActions";
import { useRaceSound } from "./useRaceSound";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const PATTERN_LABEL: Record<RacePattern, string> = {
  alternate: "Abwechselnd tippen",
  hold: "Halten und loslassen",
  rhythm: "Im Takt tippen",
  direction: "Richtungswechsel",
};

export default function RaceStage({
  race,
  code,
  phase,
  countdown,
  result,
  tvPlayerId,
  tvPlayerName,
}: {
  race: FamilyMinigameRaceTv;
  code: string;
  phase: "countdown" | "task" | "result";
  countdown: number | null;
  result: PublicFamiliePartyMinigame["result"];
  tvPlayerId: string | null;
  tvPlayerName: string | null;
}) {
  const s = sFuer(useSprache());
  const lastTap = useRef(0);
  const maxCheckpoint = Math.max(0, ...race.lanes.map((lane) => lane.checkpoint));
  const someoneFinished = race.lanes.some((lane) => lane.finished);
  useRaceSound({ countdown, checkpoint: maxCheckpoint, finished: someoneFinished });

  useEffect(() => {
    if (!tvPlayerId || phase !== "task") return;
    const send = (input: ReturnType<typeof raceKeyInput>) => {
      if (!input) return;
      if (input.kind === "tap") {
        const now = Date.now();
        if (now - lastTap.current < 70) return;
        lastTap.current = now;
      }
      const data = new FormData();
      data.set("code", code);
      data.set("kind", input.kind);
      if (input.value !== undefined) data.set("value", String(input.value));
      void familiepartyTvRaceInputAction(data);
    };
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
      if (event.repeat) return;
      const input = raceKeyInput(race.pattern, event.key, "down");
      if (!input) return;
      event.preventDefault();
      send(input);
    };
    const up = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Spacebar") return;
      const input = raceKeyInput(race.pattern, event.key, "up");
      if (!input) return;
      event.preventDefault();
      send(input);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [code, phase, race.pattern, tvPlayerId]);

  return (
    <section
      className={`fp-race fp-race--${race.theme}${phase === "result" ? " is-result" : ""}`}
      aria-label={s("Rennen Karte {n}: {name}", { n: race.cardNumber, name: s(race.cardName) })}
    >
      <header className="fp-race__head">
        <div>
          <p className="fp-race__kicker">
            {s("Karte {n}", { n: String(race.cardNumber).padStart(2, "0") })} · {s(PATTERN_LABEL[race.pattern])}
          </p>
          <h3>{s(race.cardName)}</h3>
        </div>
        <div className="fp-race__meta">
          <strong>{s("{n} Checkpoints", { n: race.checkpoints })}</strong>
          <span>
            {phase === "result"
              ? s("Zieleinlauf")
              : tvPlayerId
                ? s("TV: {name} · Pfeile + Leertaste", { name: tvPlayerName ?? s("am Zug") })
                : s("Tastatur frei – unten Person wählen")}
          </span>
        </div>
      </header>

      {phase !== "result" ? (
        <form action={familiepartyTvSeatAction} className="fp-race__seat">
          <input type="hidden" name="code" value={code} />
          <label>
            <span>{s("Am TV steuern")}</span>
            <select name="playerId" defaultValue={tvPlayerId ?? ""}>
              <option value="">{s("— noch niemand —")}</option>
              {race.lanes.map((lane) => (
                <option key={lane.playerId} value={lane.playerId}>
                  {lane.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn--quiet">
            {s("Übernehmen")}
          </button>
        </form>
      ) : null}

      {phase !== "result" ? <p className="fp-race__instruction">{s(race.instruction)}</p> : null}

      {countdown !== null ? (
        <p className="fp-race__countdown" aria-live="assertive">
          <span>{countdown > 0 ? countdown : s("LOS!")}</span>
          <small>{s("Gleichzeitiger Start · Serverzeit")}</small>
        </p>
      ) : null}

      <ol className="fp-race__lanes" aria-label={s("Läufer und Fortschritt")}>
        {race.lanes.map((lane) => (
          <li
            key={lane.playerId}
            className={`fp-race__lane${lane.finished ? " is-finished" : ""}`}
          >
            <div className="fp-race__lanehead">
              <span className="fp-race__place" aria-label={s("Platz {n}", { n: lane.place })}>
                #{lane.place}
              </span>
              <strong>{lane.name}</strong>
              <span>
                {lane.finished ? s("Ziel") : s("{a} von {b}", { a: lane.checkpoint, b: race.checkpoints })}
              </span>
            </div>
            <div
              className="fp-race__track"
              role="img"
              aria-label={s("{name}: {p} Prozent, {r}", { name: lane.name, p: lane.progress, r: s(lane.remaining) })}
            >
              {race.checkpointsAt.map((position, index) => (
                <span
                  key={position}
                  className="fp-race__checkpoint"
                  style={{ left: `${position}%` }}
                  aria-hidden
                >
                  {index + 1}
                </span>
              ))}
              <span className="fp-race__finish" aria-hidden>
                {s("Ziel")}
              </span>
              <span
                className={`fp-race__runner fp-race__runner--${lane.color}`}
                style={{ ["--race-progress" as string]: `${lane.progress}%` }}
                aria-hidden
              />
            </div>
            <div
              className="fp-race__bar"
              role="progressbar"
              aria-label={`${lane.name} Fortschritt`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={lane.progress}
            >
              <span style={{ width: `${lane.progress}%` }} />
            </div>
            <p className="fp-race__remaining">{lane.remaining}</p>
          </li>
        ))}
      </ol>

      <p className="fp-race__announce" aria-live="assertive">
        {race.announcement}
      </p>

      {phase === "result" ? (
        <ol className="fp-race__result" aria-label="Zieleinlauf">
          {race.lanes.map((lane) => {
            const award = result?.ranking.find((row) => row.playerId === lane.playerId)?.award;
            return (
              <li key={lane.playerId}>
                <span className="fp-race__resultplace">#{lane.place}</span>
                <strong>{lane.name}</strong>
                <span>{lane.finished ? "im Ziel" : lane.remaining}</span>
                {award !== undefined ? <b>+{award} Ruhm</b> : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}
