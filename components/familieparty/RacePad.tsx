"use client";

import type { FamilyMinigamePhoneTask } from "@/lib/familieparty/minigames/types";
import { familiepartyMinigameInputAction } from "@/lib/gameActions";
import { useRaceSound } from "./useRaceSound";
import { Icon, PrimaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function Hidden({ code, kind, value }: { code: string; kind: string; value?: string }) {
  return (
    <>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="kind" value={kind} />
      {value !== undefined ? <input type="hidden" name="value" value={value} /> : null}
    </>
  );
}

export default function RacePad({
  task,
  code,
}: {
  task: FamilyMinigamePhoneTask;
  code: string;
}) {
  const s = sFuer(useSprache());
  const race = task.race;
  useRaceSound({
    countdown: null,
    checkpoint: race?.checkpoint ?? 0,
    finished: race?.remaining === "Im Ziel",
  });
  if (!race) return null;

  const pips = Array.from({ length: race.checkpoints }, (_, index) => index + 1);
  const next = race.next;

  return (
    <div className="fp-pad__race">
      <p className="fp-pad__race-kicker">
        {s("Karte {n} · {name}", { n: String(race.cardNumber).padStart(2, "0"), name: s(race.cardName) })}
      </p>
      <p className="fp-pad__status" role="status" aria-live="assertive">
        {s(task.status)}
      </p>

      <div
        className="fp-pad__race-progress"
        role="progressbar"
        aria-label={s("Dein Fortschritt")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={race.progress}
      >
        <span style={{ width: `${race.progress}%` }} />
      </div>
      <div className="fp-pad__race-numbers">
        <strong>{race.progress}%</strong>
        <span>
          {s("Checkpoint {a} von {b}", { a: race.checkpoint, b: race.checkpoints })}
        </span>
        <span>{s(race.remaining)}</span>
      </div>
      <ol className="fp-pad__race-pips" aria-label={s("Deine Checkpoints")}>
        {pips.map((pip) => (
          <li key={pip} className={pip <= race.checkpoint ? "is-done" : ""}>
            <span aria-hidden><Icon name={pip <= race.checkpoint ? "check" : "lock"} size={18} /></span>
            <span className="fp-sr">Checkpoint {pip}</span>
          </li>
        ))}
      </ol>

      {race.pattern === "alternate" || race.pattern === "direction" ? (
        <div className="fp-pad__race-surfaces">
          <form action={familiepartyMinigameInputAction}>
            <Hidden code={code} kind="tap" value="left" />
            <PrimaerKnopf
              type="submit"
              className={`fp-pad__race-surface${next === "left" ? " is-next" : ""}`}
              disabled={task.disabled}
              aria-keyshortcuts="ArrowLeft"
            >
              <span aria-hidden><Icon name="chevron-left" size={22} /></span>
              <strong>{s("LINKS")}</strong>
            </PrimaerKnopf>
          </form>
          <form action={familiepartyMinigameInputAction}>
            <Hidden code={code} kind="tap" value="right" />
            <PrimaerKnopf
              type="submit"
              className={`fp-pad__race-surface${next === "right" ? " is-next" : ""}`}
              disabled={task.disabled}
              aria-keyshortcuts="ArrowRight"
            >
              <span aria-hidden><Icon name="chevron-right" size={22} /></span>
              <strong>{s("RECHTS")}</strong>
            </PrimaerKnopf>
          </form>
        </div>
      ) : null}

      {race.pattern === "hold" ? (
        <div className="fp-pad__race-surfaces">
          <form action={familiepartyMinigameInputAction}>
            <Hidden code={code} kind="hold" />
            <PrimaerKnopf
              type="submit"
              className={`fp-pad__race-surface${next === "hold" ? " is-next" : ""}`}
              disabled={task.disabled || next === "release"}
            >
              <span aria-hidden><Icon name="pause" size={22} /></span>
              <strong>{s("HALTEN")}</strong>
            </PrimaerKnopf>
          </form>
          <form action={familiepartyMinigameInputAction}>
            <Hidden code={code} kind="release" />
            <PrimaerKnopf
              type="submit"
              className={`fp-pad__race-surface${next === "release" ? " is-next" : ""}`}
              disabled={task.disabled || next === "hold"}
            >
              <span aria-hidden><Icon name="play" size={22} /></span>
              <strong>{s("LOSLASSEN")}</strong>
            </PrimaerKnopf>
          </form>
        </div>
      ) : null}

      {race.pattern === "rhythm" ? (
        <form action={familiepartyMinigameInputAction} className="fp-pad__race-single">
          <Hidden code={code} kind="tap" />
          <PrimaerKnopf
            type="submit"
            className="fp-pad__race-surface fp-pad__race-surface--single"
            disabled={task.disabled}
            aria-keyshortcuts="Space"
          >
            <span aria-hidden><Icon name="play" size={22} /></span>
            <strong>{s("JETZT TIPPEN")}</strong>
          </PrimaerKnopf>
        </form>
      ) : null}

      <p className="gamepad__hint">{s(task.hand ?? "")}</p>
      {race.last ? <p className="gamepad__hint">{s(race.last)}</p> : null}
    </div>
  );
}
