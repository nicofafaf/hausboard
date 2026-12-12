"use client";

import { useCallback, useEffect, useState } from "react";
import type { FamilyMinigameInput } from "@/lib/familieparty/minigames/types";
import type { SofortPublic } from "@/lib/familieparty/sofort-types";
import { PhoneTask } from "../SoloMinigame";
import styles from "./Sofort.module.css";

export default function SofortPad({
  code,
  initial,
  playerId,
  playerName,
}: {
  code: string;
  initial: SofortPublic;
  playerId: string;
  playerName: string;
}) {
  const [room, setRoom] = useState<SofortPublic>(initial);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`/api/familieparty/sofort/${code}?view=play`, { cache: "no-store" });
    if (!response.ok) return;
    setRoom((await response.json()) as SofortPublic);
  }, [code]);

  useEffect(() => {
    const timer = window.setInterval(() => void load(), 500);
    return () => window.clearInterval(timer);
  }, [load]);

  const send = (input: FamilyMinigameInput) => {
    void fetch("/api/familieparty/sofort", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "input", code, input }),
    })
      .then((response) => response.json())
      .then((data: { ok: boolean; error?: string }) => {
        if (!data.ok && data.error) setError(data.error);
      })
      .catch(() => setError("Die Eingabe kam nicht an."));
  };

  const countdown =
    room.status === "countdown" && room.countdownEndsAt
      ? Math.max(1, Math.ceil((room.countdownEndsAt - Date.now()) / 1000))
      : null;
  const own = room.result?.rows.find((row) => row.playerId === playerId) ?? null;

  return (
    <main className={styles.pad}>
      <header className={styles.padHead}>
        <p className={styles.kicker}>Sofortspiel</p>
        <h1>{room.title}</h1>
        <p>{playerName}</p>
      </header>

      {error ? <p className={styles.error} role="alert">{error}</p> : null}

      {room.status === "lobby" ? (
        <section className={styles.padPanel}>
          <h2>Du bist dabei.</h2>
          <p>Warte am TV auf den Start. Code {room.code}.</p>
          <ul className={styles.players}>
            {room.players.map((player) => (
              <li key={player.id}>{player.name}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {countdown ? <p className={styles.padCount}>{countdown}</p> : null}

      {(room.status === "task" || room.status === "countdown") && !countdown ? (
        <section className={styles.padPanel} aria-label="Deine Aufgabe">
          <PhoneTask task={room.phone} onInput={send} />
        </section>
      ) : null}

      {room.status === "result" ? (
        <section className={styles.padPanel}>
          <h2>{room.result?.winnerNames.join(" & ") || "Kein Sieger"}</h2>
          {own ? <p>Du: {own.label}</p> : null}
          <p>Zurück am TV wählen. Nichts wird gespeichert.</p>
        </section>
      ) : null}
    </main>
  );
}
