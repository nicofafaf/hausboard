"use client";

/**
 * Einzelspiel: ein Minispiel ohne Partie. Der Lauf startet sofort, die Uhr
 * läuft lokal, und am Ende steht das Ergebnis mit Rekord, „Nochmal“ und
 * „Anderes Spiel“. Keine Punkte, keine Lobby, kein Raum.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveSoloRecordAction } from "@/lib/gameActions";
import {
  SOLO_PRACTICE_HREF,
  soloEvaluate,
  soloInput,
  soloPhone,
  soloTv,
  startSoloRun,
} from "@/lib/familieparty/solo";
import HeilbronnStage from "./HeilbronnStage";
import { MixPad, SteerPad } from "./HeilbronnPads";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePhoneTask,
  FamilyMinigameRun,
} from "@/lib/familieparty/minigames/types";

export function SoloMinigame({
  gameId,
  title,
  playerId,
  playerName,
  backHref,
}: {
  gameId: FamilyMinigameId;
  title: string;
  playerId: string;
  playerName: string;
  backHref: string;
}) {
  const [run, setRun] = useState<FamilyMinigameRun | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [result, setResult] = useState<FamilyMinigameEvaluation | null>(null);
  const [score, setScore] = useState<{ points: number; bestPoints: number | null } | null>(null);
  const saved = useRef(false);

  const start = useCallback(() => {
    saved.current = false;
    setResult(null);
    setScore(null);
    setRun(startSoloRun(gameId, { id: playerId, name: playerName }, Date.now()));
    setNow(Date.now());
  }, [gameId, playerId, playerName]);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!run || result || now < run.endsAt) return;
    const evaluation = soloEvaluate(run, now);
    setResult(evaluation);
    const core = evaluation.coreValues?.[playerId];
    if (!core || saved.current) return;
    saved.current = true;
    void saveSoloRecordAction({
      gameId,
      value: core.value,
      display: core.display,
      unit: core.unit,
      better: core.better,
    }).then((savedRecord) => {
      setScore(savedRecord);
    });
  }, [run, result, now, gameId, playerId]);

  const input = (value: FamilyMinigameInput) => {
    if (!run || result) return;
    setRun((current) => (current ? soloInput(current, playerId, value, Date.now()) : current));
  };

  if (!run) {
    return <p className="panel__meta">Spiel startet …</p>;
  }

  const tv = soloTv(run, now, result);
  const task = soloPhone(run, playerId, now, result);
  const countdown = Math.max(0, Math.ceil((run.countdownEndsAt - now) / 1000));
  const secondsLeft = Math.max(0, Math.ceil((run.endsAt - now) / 1000));

  return (
    <div className={`solo${task?.mode === "sort" ? " solo--sort" : ""}`}>
      <section className="solo__stage" aria-label="Spielbühne">
        <p className="solo__kicker">{tv.kicker}</p>
        <h2 className="solo__headline">{tv.headline}</h2>
        <p className="solo__instruction">{tv.instruction}</p>
        {tv.detail ? <p className="solo__detail">{tv.detail}</p> : null}

        {countdown > 0 ? (
          <p className="solo__count" role="status">
            {countdown}
          </p>
        ) : (
          <p className="solo__clock" role="timer">
            {secondsLeft} s
          </p>
        )}

        {tv.scene ? <HeilbronnStage view={tv} /> : null}

        {!tv.scene && tv.cells.length > 0 ? (
          <div
            className="solo__cells"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(6, tv.columns))}, minmax(0, 1fr))` }}
          >
            {tv.cells.map((cell, index) => (
              <span key={`${cell.label}-${index}`} className={`solo__cell is-${cell.tone ?? "idle"}`}>
                {cell.label}
              </span>
            ))}
          </div>
        ) : null}

        {tv.sluice ? (
          <div className="solo__sluice" aria-label="Schleusenkammern">
            {tv.sluice.chambers.map((chamber) => (
              <div key={chamber.playerId} className="solo__chamber">
                <span className="solo__chamber-name">{chamber.name}</span>
                <span className="solo__bar">
                  <span style={{ width: `${Math.max(0, Math.min(100, chamber.fillPercent))}%` }} />
                </span>
                <span className="solo__chamber-value">{chamber.status}</span>
              </div>
            ))}
          </div>
        ) : null}

        {!tv.scene && tv.players.length > 0 ? (
          <ul className="solo__players">
            {tv.players.map((player) => (
              <li key={player.playerId}>
                <strong>{player.name}</strong>
                <span>{player.status}</span>
                {player.value ? <span>{player.value}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {result ? (
        <section className="solo__result" aria-label="Ergebnis">
          <h3 className="solo__result-title">Ergebnis</h3>
          <ul className="solo__result-rows">
            {result.rows.map((row) => (
              <li key={row.playerId}>
                <strong>{row.name}</strong>
                <span>{row.label}</span>
              </li>
            ))}
          </ul>
          {result.solution ? <p className="solo__detail">{result.solution}</p> : null}
          {score ? (
            <>
              <p className="solo__record">neu: {score.points} Punkte</p>
              {score.bestPoints !== null ? (
                <p className="solo__record">Bestwert: {score.bestPoints} Punkte</p>
              ) : null}
            </>
          ) : null}
          <div className="solo__actions">
            <button type="button" className="btn" onClick={start}>
              Nochmal
            </button>
            <Link className="btn btn--quiet" href={backHref}>
              Anderes Spiel
            </Link>
            <Link className="btn btn--quiet" href={SOLO_PRACTICE_HREF}>
              Üben
            </Link>
          </div>
        </section>
      ) : (
        <section className="solo__pad" aria-label="Deine Steuerung">
          <PhoneTask task={task} onInput={input} />
        </section>
      )}
    </div>
  );
}

export function PhoneTask({
  task,
  onInput,
}: {
  task: FamilyMinigamePhoneTask | null;
  onInput: (input: FamilyMinigameInput) => void;
}) {
  const [number, setNumber] = useState("");
  const [range, setRange] = useState(5);
  const [slider, setSlider] = useState(5);

  useEffect(() => {
    setNumber("");
    setRange(Math.round((((task?.min ?? 0) + (task?.max ?? 100)) / 2) / Math.max(1, task?.step ?? 1)) * Math.max(1, task?.step ?? 1));
    setSlider(5);
  }, [task?.gameId, task?.min, task?.max, task?.step]);

  if (!task) return <p className="panel__meta">Warte auf die Aufgabe …</p>;

  const disabled = task.disabled;

  if (task.mode === "steer") {
    return <SteerPad task={task} onSend={onInput} />;
  }

  if (task.mode === "mix") {
    return <MixPad task={task} onSend={onInput} />;
  }

  if (task.mode === "tap") {
    return (
      <div className="solo__task">
        <p className="solo__status" role="status" aria-live="assertive">
          {task.status}
        </p>
        {task.hand ? <p className="solo__hint">{task.hand}</p> : null}
        {task.controls?.length ? (
          <div className="solo__buttons">
            {task.controls.includes("hold") ? (
              <button type="button" className="btn solo__big" disabled={disabled} onClick={() => onInput({ kind: "hold" })}>
                HALTEN
              </button>
            ) : null}
            {task.controls.includes("release") ? (
              <button type="button" className="btn" disabled={disabled} onClick={() => onInput({ kind: "release" })}>
                LOSLASSEN
              </button>
            ) : null}
            {task.controls.includes("open") ? (
              <button type="button" className="btn solo__big" disabled={disabled} onClick={() => onInput({ kind: "open" })}>
                TOR ÖFFNEN
              </button>
            ) : null}
          </div>
        ) : (
          <button type="button" className="btn solo__big" disabled={disabled} onClick={() => onInput({ kind: "tap" })}>
            {task.tapLabel ?? (task.phase === "task" ? "JETZT TIPPEN" : "Bereit")}
          </button>
        )}
      </div>
    );
  }

  if (task.mode === "number" || task.mode === "estimate") {
    return (
      <div className="solo__task">
        <p className="solo__status">{task.instruction}</p>
        {task.detail ? <p className="solo__hint">{task.detail}</p> : null}
        <form
          className="solo__form"
          onSubmit={(event) => {
            event.preventDefault();
            const value = Number(number);
            if (!Number.isFinite(value)) return;
            onInput({ kind: task.mode === "estimate" ? "estimate" : "number", value });
            setNumber("");
          }}
        >
          <input
            type="number"
            inputMode="numeric"
            min={task.min ?? 0}
            max={task.max ?? 999}
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            disabled={disabled}
            aria-label="Deine Zahl"
            required
          />
          <button type="submit" className="btn" disabled={disabled}>
            {task.confirmLabel ?? "Tippen"}
          </button>
        </form>
        <p className="solo__hint">{task.status}</p>
      </div>
    );
  }

  if (task.mode === "range") {
    const min = task.min ?? 0;
    const max = task.max ?? 100;
    const step = task.step ?? 1;
    const unit = task.unit ?? "m";
    return (
      <div className="solo__task">
        <p className="solo__status">{task.instruction}</p>
        {task.detail ? <p className="solo__hint">{task.detail}</p> : null}
        <output className="solo__output">
          {range} {unit}
        </output>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={range}
          onChange={(event) => setRange(Number(event.target.value))}
          disabled={disabled}
          aria-label={`Wert in ${unit}`}
        />
        <button type="button" className="btn solo__big" disabled={disabled} onClick={() => onInput({ kind: "estimate", value: range })}>
          {task.confirmLabel ?? "Bestätigen"}
        </button>
        <p className="solo__hint">{task.status}</p>
      </div>
    );
  }

  if (task.mode === "slider") {
    return (
      <div className="solo__task">
        <p className="solo__status">{task.detail ?? task.instruction}</p>
        <div className="solo__slider">
          <button type="button" className="btn btn--quiet" disabled={disabled || slider <= (task.min ?? 0)} onClick={() => setSlider((value) => Math.max(task.min ?? 0, value - 1))} aria-label="Kleiner">
            −
          </button>
          <output>{slider}</output>
          <button type="button" className="btn btn--quiet" disabled={disabled || slider >= (task.max ?? 10)} onClick={() => setSlider((value) => Math.min(task.max ?? 10, value + 1))} aria-label="Größer">
            +
          </button>
        </div>
        <button type="button" className="btn" disabled={disabled} onClick={() => onInput({ kind: "slider", value: slider })}>
          Hälfte setzen
        </button>
        <p className="solo__hint">{task.status}</p>
      </div>
    );
  }

  if (task.mode === "sort") {
    const cards = task.cards ?? [];
    const move = (index: number, direction: "up" | "down") => {
      onInput({ kind: "move", index, direction });
    };
    return (
      <div className="solo__task solo__sort">
        <p className="solo__status">{task.instruction}</p>
        {task.detail ? <p className="solo__hint">{task.detail}</p> : null}
        <ol className="solo__sortlist">
          {cards.map((card, index) => (
            <li key={card.id}>
              <span className="solo__sortlabel">{card.label}</span>
              <span className="solo__sortbuttons">
                <button
                  type="button"
                  className="btn btn--quiet"
                  disabled={disabled || task.submitted || index === 0}
                  onClick={() => move(index, "up")}
                  aria-label={`${card.label} nach oben`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn--quiet"
                  disabled={disabled || task.submitted || index === cards.length - 1}
                  onClick={() => move(index, "down")}
                  aria-label={`${card.label} nach unten`}
                >
                  ↓
                </button>
              </span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn solo__big"
          disabled={disabled || task.submitted}
          onClick={() => onInput({ kind: "submit" })}
        >
          {task.submitted ? "Abgegeben" : "Abgeben"}
        </button>
        <p className="solo__hint">{task.status}</p>
      </div>
    );
  }

  if (task.mode === "sequence" || task.mode === "grid" || task.mode === "choice" || task.mode === "memory") {
    const options = task.options ?? task.cards ?? [];
    return (
      <div className="solo__task">
        <p className="solo__status">{task.status}</p>
        {task.detail ? <p className="solo__hint">{task.detail}</p> : null}
        <div
          className="solo__cells"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(5, task.columns ?? 3))}, minmax(0, 1fr))` }}
        >
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              className="btn btn--quiet solo__cellbtn"
              disabled={disabled}
              onClick={() => onInput({ kind: "cell", value: option.id, index: Number(option.id) })}
            >
              {option.image ? <img src={option.image.src} alt={option.image.alt} loading="lazy" /> : null}
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="solo__task">
      <p className="solo__status">{task.status}</p>
      <button type="button" className="btn solo__big" disabled={disabled} onClick={() => onInput({ kind: "tap" })}>
        Weiter
      </button>
    </div>
  );
}
