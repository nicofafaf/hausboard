"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigameModule,
  familyMinigamePhone,
  familyMinigameTv,
} from "@/lib/games/familieparty/minigames/framework";
import { familyMinigameMeta } from "@/lib/games/familieparty/minigames/catalog";
import type {
  FamilyMinigameInput,
  FamilyMinigamePhoneTask,
  FamilyMinigameRun,
} from "@/lib/games/familieparty/minigames/types";
import type { MinigameCard } from "@/lib/games/familieparty/minigame-pool";
import { ALL_PLACES, type Place } from "@/lib/games/wo-liegt-was/logic";
import styles from "./MinigameHeat.module.css";

export interface HeatOutcome {
  playerId: string;
  score: number;
  label: string;
  valid: boolean;
}

export interface MinigameHeatProps {
  card: MinigameCard;
  player: { id: string; name: string };
  seed: number;
  onDone: (outcome: HeatOutcome) => void;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRun(card: MinigameCard, player: { id: string; name: string }, seed: number): FamilyMinigameRun {
  const module = familyMinigameModule(card.id as Parameters<typeof familyMinigameModule>[0]);
  const meta = familyMinigameMeta(card.id as Parameters<typeof familyMinigameMeta>[0]);
  const now = Date.now();
  const countdownEndsAt = now + 1_200;
  const endsAt = countdownEndsAt + Math.min(25_000, module.durationMs);
  const random = seededRandom(seed);
  const state = module.start({
    players: [player],
    playAt: countdownEndsAt,
    endsAt,
    random,
    round: 1,
    mode: "ffa",
    teams: {},
    teamDefinitions: [],
  });
  return {
    gameId: card.id as FamilyMinigameRun["gameId"],
    title: module.title,
    players: [player],
    startedAt: now,
    countdownEndsAt,
    endsAt,
    state,
    accepted: 0,
    mode: "ffa",
    teams: {},
    teamDefinitions: [],
    form: meta.form,
    metric: meta.metric,
    practice: false,
  };
}

function mapPlace(seed: number): { place: Place; options: Place[] } {
  const random = seededRandom(seed);
  const pool = ALL_PLACES.filter(
    (place) => Boolean(place.questionImage) && !place.photoPending,
  );
  const place = pool[Math.floor(random() * pool.length)];
  const others = pool.filter((entry) => entry.id !== place.id);
  for (let index = others.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [others[index], others[swap]] = [others[swap], others[index]];
  }
  return { place, options: [place, ...others.slice(0, 3)].sort(() => random() - 0.5) };
}

function MapHeat({ player, seed, onDone }: Omit<MinigameHeatProps, "card">) {
  const { place, options } = useMemo(() => mapPlace(seed), [seed]);
  const [started, setStarted] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!started || answer) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [started, answer]);

  useEffect(() => {
    if (!started || answer || now === 0) return;
    if (now - startedAt < 12_000) return;
    setAnswer("__timeout__");
    if (!sent.current) {
      sent.current = true;
      onDone({ playerId: player.id, score: 0, label: "Zeit vorbei", valid: false });
    }
  }, [answer, now, onDone, player.id, started, startedAt]);

  function choose(id: string) {
    if (answer) return;
    const correct = id === place.id;
    const elapsed = Math.max(0, Date.now() - startedAt);
    setAnswer(id);
    if (!sent.current) {
      sent.current = true;
      onDone({
        playerId: player.id,
        score: correct ? Math.max(1, 1_000 - Math.floor(elapsed / 20)) : 0,
        label: correct ? `richtig · ${(elapsed / 1000).toFixed(1)} s` : "falscher Ort",
        valid: correct,
      });
    }
  }

  if (!started) {
    return (
      <div className={styles.intro}>
        <p className={styles.kicker}>Wo liegt was?</p>
        <h3 className={styles.introTitle}>{player.name}, bereit?</h3>
        <p>Ein Foto, vier Orte. Tippe auf den richtigen Ort. Zwölf Sekunden.</p>
        <button
          type="button"
          className={styles.start}
          onClick={() => {
            const at = Date.now();
            setStarted(true);
            setStartedAt(at);
            setNow(at);
          }}
        >
          Karte zeigen
        </button>
      </div>
    );
  }

  const seconds = Math.max(0, 12 - Math.floor((now - startedAt) / 1000));
  return (
    <div className={styles.mapGame}>
      <div className={styles.gameHead}>
        <div>
          <p className={styles.kicker}>Wo liegt was?</p>
          <h3>{player.name} · Kartenrunde</h3>
        </div>
        <span className={styles.clock}>{seconds} s</span>
      </div>
      {place.questionImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.photo} src={place.questionImage} alt={place.altText} />
      ) : null}
      <p className={styles.question}>Wo steht dieses Motiv?</p>
      <div className={styles.mapOptions}>
        {options.map((option) => {
          const chosen = answer === option.id;
          const correct = option.id === place.id;
          return (
            <button
              key={option.id}
              type="button"
              className={[
                styles.mapOption,
                chosen ? (correct ? styles.correct : styles.wrong) : "",
                answer && correct ? styles.correct : "",
              ].join(" ")}
              disabled={Boolean(answer)}
              onClick={() => choose(option.id)}
            >
              {option.name}
            </button>
          );
        })}
      </div>
      {answer ? (
        <p className={styles.resultLine} role="status">
          {answer === place.id ? "Richtig." : `Richtig wäre ${place.name}.`} {place.resolution}
        </p>
      ) : null}
    </div>
  );
}

function InputPad({
  task,
  send,
}: {
  task: FamilyMinigamePhoneTask;
  send: (input: FamilyMinigameInput) => void;
}) {
  const [number, setNumber] = useState("");
  const [order, setOrder] = useState<string[] | null>(null);
  const cards = task.cards ?? [];
  const visibleOrder = order ?? cards.map((card) => card.id);

  function move(index: number, direction: "up" | "down") {
    const next = [...visibleOrder];
    const swap = direction === "up" ? index - 1 : index + 1;
    if (swap < 0 || swap >= next.length) return;
    [next[index], next[swap]] = [next[swap], next[index]];
    setOrder(next);
    send({ kind: "move", index, direction });
  }

  if (task.mode === "tap") {
    return (
      <button
        type="button"
        className={styles.tap}
        disabled={task.disabled}
        onClick={() => send({ kind: "tap" })}
      >
        {task.status || "Tippen"}
      </button>
    );
  }

  if (task.mode === "number" || task.mode === "estimate") {
    return (
      <form
        className={styles.numberRow}
        onSubmit={(event) => {
          event.preventDefault();
          if (!number.trim()) return;
          send({
            kind: task.mode === "number" ? "number" : "estimate",
            value: Number(number.replace(",", ".")),
          });
          setNumber("");
        }}
      >
        <input
          className={styles.numberInput}
          inputMode="decimal"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          placeholder={task.min !== undefined ? `${task.min}–${task.max ?? "?"}` : "Zahl"}
          disabled={task.disabled}
          aria-label="Deine Zahl"
        />
        <button type="submit" className={styles.send} disabled={task.disabled || !number.trim()}>
          Senden
        </button>
      </form>
    );
  }

  if (task.mode === "sequence") {
    return (
      <div className={styles.sequence} role="group" aria-label="Felder in der gemerkten Reihenfolge">
        {Array.from({ length: 9 }, (_, index) => (
          <button
            key={index}
            type="button"
            disabled={task.disabled}
            onClick={() => send({ kind: "cell", value: index })}
          >
            {index + 1}
          </button>
        ))}
      </div>
    );
  }

  if (task.mode === "slider") {
    return (
      <form
        className={styles.sliderRow}
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get("slider"));
          send({ kind: "slider", value });
        }}
      >
        <input
          name="slider"
          type="range"
          min={task.min ?? 0}
          max={task.max ?? 10}
          step={task.step ?? 1}
          defaultValue={Math.round(((task.min ?? 0) + (task.max ?? 10)) / 2)}
          disabled={task.disabled}
        />
        <button type="submit" className={styles.send} disabled={task.disabled}>
          Setzen
        </button>
      </form>
    );
  }

  if (task.mode === "sort") {
    return (
      <div className={styles.sort}>
        <ol>
          {visibleOrder.map((id, index) => {
            const card = cards.find((entry) => entry.id === id);
            return (
              <li key={id}>
                <span>{card?.label ?? id}</span>
                <button
                  type="button"
                  disabled={task.disabled || index === 0}
                  onClick={() => move(index, "up")}
                  aria-label="nach oben"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={task.disabled || index === visibleOrder.length - 1}
                  onClick={() => move(index, "down")}
                  aria-label="nach unten"
                >
                  ↓
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className={styles.send}
          disabled={task.disabled || task.submitted}
          onClick={() => send({ kind: "submit" })}
        >
          Abgeben
        </button>
      </div>
    );
  }

  if (task.mode === "choice") {
    return (
      <div className={styles.choiceGrid} role="group">
        {(task.options ?? []).map((option, index) => (
          <button
            key={option.id}
            type="button"
            disabled={task.disabled}
            onClick={() => send({ kind: "choice", value: index })}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  }

  if (task.mode === "grid") {
    return (
      <div className={styles.choiceGrid} role="group" aria-label="Felderraster">
        {(task.options ?? []).map((option) => {
          const index = Number(option.id);
          return (
            <button
              key={option.id}
              type="button"
              disabled={task.disabled}
              onClick={() => send({ kind: "cell", index, value: index })}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (task.mode === "range") {
    return (
      <form
        className={styles.sliderRow}
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get("range"));
          send({ kind: "estimate", value });
        }}
      >
        <input
          name="range"
          type="range"
          min={task.min ?? 0}
          max={task.max ?? 100}
          step={task.step ?? 1}
          defaultValue={Math.round(((task.min ?? 0) + (task.max ?? 100)) / 2)}
          disabled={task.disabled}
          aria-label="Strecke in Metern"
        />
        <button type="submit" className={styles.send} disabled={task.disabled}>
          {task.confirmLabel ?? "Bestätigen"}
        </button>
      </form>
    );
  }

  if (task.mode === "memory") {
    return (
      <div className={styles.choiceGrid} role="group">
        {(task.options ?? []).map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={task.disabled}
            onClick={() =>
              send(
                task.memoryStep === "bet"
                  ? { kind: "bet", value: option.id }
                  : { kind: "pick", value: option.id },
              )
            }
          >
            {task.memoryStep === "bet" ? `Wette ${option.label}` : option.label}
          </button>
        ))}
      </div>
    );
  }

  if (task.mode === "race" && task.race) {
    const next = task.race.next;
    if (next === "hold" || next === "release") {
      const start = (event: PointerEvent<HTMLButtonElement>) => {
        event.preventDefault();
        send({ kind: "hold" });
      };
      const end = (event: PointerEvent<HTMLButtonElement>) => {
        event.preventDefault();
        send({ kind: "release" });
      };
      return (
        <button
          type="button"
          className={styles.tap}
          disabled={task.disabled}
          onPointerDown={next === "hold" ? start : undefined}
          onPointerUp={next === "release" ? end : undefined}
          onPointerCancel={next === "release" ? end : undefined}
        >
          {next === "hold" ? "Halten" : "Loslassen"}
        </button>
      );
    }
    if (next === "left" || next === "right") {
      return (
        <div className={styles.raceButtons}>
          {next === "left" ? (
            <button
              type="button"
              className={styles.tap}
              disabled={task.disabled}
              onPointerDown={() => send({ kind: "tap", value: "left" })}
            >
              ◀ Links
            </button>
          ) : (
            <button
              type="button"
              className={styles.tap}
              disabled={task.disabled}
              onPointerDown={() => send({ kind: "tap", value: "right" })}
            >
              Rechts ▶
            </button>
          )}
          <p>{task.race.remaining}</p>
        </div>
      );
    }
    return (
      <button
        type="button"
        className={styles.tap}
        disabled={task.disabled}
        onPointerDown={() => send({ kind: "tap" })}
      >
        Takt
      </button>
    );
  }

  return <p className={styles.hint}>{task.instruction}</p>;
}

export default function MinigameHeat({ card, player, seed, onDone }: MinigameHeatProps) {
  const [run, setRun] = useState<FamilyMinigameRun | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);
  const runRef = useRef<FamilyMinigameRun | null>(null);
  runRef.current = run;

  useEffect(() => {
    if (!run) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [run]);

  const finished = Boolean(run && now >= run.endsAt);
  const evaluation = useMemo(
    () => (run && finished ? evaluateFamilyMinigame(run, now) : null),
    [finished, now, run],
  );

  useEffect(() => {
    if (!run || !evaluation || sent.current) return;
    sent.current = true;
    const row = evaluation.rows.find((entry) => entry.playerId === player.id);
    onDone({
      playerId: player.id,
      score: row?.score ?? 0,
      label: row?.label ?? "keine Eingabe",
      valid: row?.valid ?? false,
    });
  }, [evaluation, onDone, player.id, run]);

  if (card.isMap) {
    return <MapHeat player={player} seed={seed} onDone={onDone} />;
  }

  if (!run) {
    const meta = familyMinigameMeta(card.id as Parameters<typeof familyMinigameMeta>[0]);
    return (
      <div className={styles.intro}>
        <p className={styles.kicker}>Nächster Durchgang</p>
        <h3 className={styles.introTitle}>{player.name}, bereit?</h3>
        <p>{card.title} · {meta.goal}</p>
        <button
          type="button"
          className={styles.start}
          onClick={() => {
            const next = buildRun(card, player, seed);
            setRun(next);
            setNow(Date.now());
          }}
        >
          Los
        </button>
      </div>
    );
  }

  const tv = familyMinigameTv(run, now, evaluation);
  const phone = familyMinigamePhone(run, player.id, now, evaluation);
  const phase = now < run.countdownEndsAt ? "countdown" : now < run.endsAt ? "task" : "result";

  function send(input: FamilyMinigameInput) {
    const current = runRef.current;
    if (!current) return;
    try {
      const next = applyFamilyMinigameInput(current, player.id, input, Date.now());
      setRun(next);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Eingabe nicht möglich.");
    }
  }

  return (
    <div className={styles.game}>
      <div className={styles.gameHead}>
        <div>
          <p className={styles.kicker}>{tv.kicker}</p>
          <h3>{tv.headline}</h3>
        </div>
        <span className={styles.clock}>
          {phase === "countdown"
            ? `Start in ${Math.max(0, Math.ceil((run.countdownEndsAt - now) / 1000))}`
            : phase === "task"
              ? `Noch ${Math.max(0, Math.ceil((run.endsAt - now) / 1000))} s`
              : "Ergebnis"}
        </span>
      </div>

      <p className={styles.instruction}>{tv.instruction}</p>
      {tv.detail ? <p className={styles.detail}>{tv.detail}</p> : null}

      {phase === "countdown" ? (
        <p className={styles.countdown} aria-live="assertive">
          {Math.max(1, Math.ceil((run.countdownEndsAt - now) / 1000))}
        </p>
      ) : tv.race ? (
        <div className={styles.race}>
          <div className={styles.track}>
            <span style={{ width: `${tv.race.lanes[0]?.progress ?? 0}%` }} />
          </div>
          <p>
            {tv.race.lanes[0]?.checkpoint ?? 0} von {tv.race.checkpoints} Checkpoints ·{" "}
            {tv.race.lanes[0]?.remaining}
          </p>
        </div>
      ) : (
        <ol
          className={styles.cells}
          style={{ gridTemplateColumns: `repeat(${Math.max(1, tv.columns)}, minmax(0, 1fr))` }}
        >
          {tv.cells.map((cell, index) => (
            <li key={`${cell.label}-${index}`} className={styles[`tone-${cell.tone ?? "idle"}`]}>
              {cell.label}
            </li>
          ))}
        </ol>
      )}

      {tv.solution && phase === "result" ? (
        <p className={styles.solution}>Auflösung: {tv.solution}</p>
      ) : null}

      <div className={styles.players}>
        {tv.players.map((entry) => (
          <span key={entry.playerId}>
            <strong>{entry.name}</strong> {entry.status}
          </span>
        ))}
      </div>

      {phone ? (
        <div className={styles.pad}>
          <p className={styles.padStatus} role="status" aria-live="polite">
            {error ?? phone.status}
          </p>
          <InputPad task={phone} send={send} />
          {phone.submitted ? <p className={styles.hint}>Eingabe gespeichert. Warte auf die Auswertung.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
