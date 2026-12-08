"use client";

import { useEffect, useState } from "react";
import type { FamilyDuelSession } from "@/lib/games/familieparty/game-v2";
import { duelStakeLabel } from "@/lib/games/familieparty/duel";
import MinigameHeat, { type HeatOutcome } from "./MinigameHeat";
import styles from "./DuelStage.module.css";

export interface DuelStageProps {
  session: FamilyDuelSession;
  names: Record<string, string>;
  onWinner: (winnerId: string) => void;
}

type Step = "challenger" | "opponent" | "result";

export default function DuelStage({ session, names, onWinner }: DuelStageProps) {
  const [step, setStep] = useState<Step>("challenger");
  const [challenger, setChallenger] = useState<HeatOutcome | null>(null);
  const [opponent, setOpponent] = useState<HeatOutcome | null>(null);

  useEffect(() => {
    setStep("challenger");
    setChallenger(null);
    setOpponent(null);
  }, [session.duel.round]);

  const challengerName = names[session.duel.challengerId] ?? "Herausforderer";
  const opponentName = names[session.duel.opponentId] ?? "Gegner";
  const scores = session.duel.wins;

  const winner =
    challenger && opponent
      ? challenger.score === opponent.score
        ? Math.random() < 0.5
          ? session.duel.challengerId
          : session.duel.opponentId
        : challenger.score > opponent.score
          ? session.duel.challengerId
          : session.duel.opponentId
      : null;

  return (
    <div className={styles.duel}>
      <header className={styles.head}>
        <p className={styles.kicker}>Duell · Best of 3</p>
        <h3>
          {challengerName} <span>gegen</span> {opponentName}
        </h3>
        <p className={styles.stake}>
          Einsatz: {duelStakeLabel(session.duel.stake)} · Runde {session.duel.round}
        </p>
      </header>

      <div className={styles.score}>
        <span className={scores[session.duel.challengerId] >= 1 ? styles.leading : ""}>
          {challengerName} · {scores[session.duel.challengerId] ?? 0}
        </span>
        <span className={scores[session.duel.opponentId] >= 1 ? styles.leading : ""}>
          {opponentName} · {scores[session.duel.opponentId] ?? 0}
        </span>
      </div>

      {step === "challenger" ? (
        <MinigameHeat
          key={`${session.duel.round}-c`}
          card={session.card}
          player={{ id: session.duel.challengerId, name: challengerName }}
          seed={session.seed + session.duel.round * 7919}
          onDone={(outcome) => {
            setChallenger(outcome);
            setStep("opponent");
          }}
        />
      ) : step === "opponent" ? (
        <MinigameHeat
          key={`${session.duel.round}-o`}
          card={session.card}
          player={{ id: session.duel.opponentId, name: opponentName }}
          seed={session.seed + session.duel.round * 7919}
          onDone={(outcome) => {
            setOpponent(outcome);
            setStep("result");
          }}
        />
      ) : (
        <div className={styles.result}>
          <p className={styles.kicker}>Runde {session.duel.round}</p>
          <h4>{winner ? `${names[winner] ?? "Jemand"} gewinnt die Runde` : "Runde offen"}</h4>
          <div className={styles.values}>
            <span>
              {challengerName}: {challenger?.label ?? "–"}
            </span>
            <span>
              {opponentName}: {opponent?.label ?? "–"}
            </span>
          </div>
          <button
            type="button"
            className={styles.next}
            disabled={!winner}
            onClick={() => winner && onWinner(winner)}
          >
            Weiter
          </button>
        </div>
      )}
    </div>
  );
}
