"use client";

/**
 * Runde BD: ein gemeinsamer Rahmen für jede Minispiel-Aufgabe am Handy.
 *
 * Alle Spiele zeigen denselben Aufbau: Kicker, Titel, Statusband, Aufgabe,
 * Fuß mit Hand-Hinweis und Ergebnis. Die Bedienung selbst kommt als Kind.
 */

import type { ReactNode } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { FamilyMinigamePhoneTask } from "@/lib/familieparty/minigames/types";
import styles from "./MinispielRahmen.module.css";

const MODUS: Record<FamilyMinigamePhoneTask["mode"], string> = {
  tap: "Tippen",
  number: "Zahl",
  sequence: "Folge",
  slider: "Regler",
  range: "Bereich",
  estimate: "Schätzen",
  sort: "Reihenfolge",
  choice: "Auswahl",
  grid: "Raster",
  memory: "Merken",
  race: "Rennen",
  steer: "Steuern",
  mix: "Mischen",
};

export function MinispielRahmen({
  task,
  children,
}: {
  task: FamilyMinigamePhoneTask;
  children: ReactNode;
}) {
  const s = sFuer(useSprache());
  const ergebnis = task.phase === "result";
  const gespeichert = !ergebnis && task.submitted;
  const hinweis =
    task.hand ??
    (task.phase === "countdown"
      ? "Gleich geht es los. Halte das Handy bereit."
      : task.instruction);
  return (
    <div className={styles.rahmen} data-phase={task.phase} data-game={task.gameId} data-mode={task.mode}>
      <header className={styles.head}>
        <p className={styles.kicker}>{s("Minispiel · {m}", { m: s(MODUS[task.mode] ?? "Aufgabe") })}</p>
        <h2 className={styles.titel}>{s(task.title)}</h2>
        <p className={styles.status} role="status" aria-live="polite">
          {s(task.status || "Mach dich bereit.")}
        </p>
      </header>
      <div className={styles.koerper}>{children}</div>
      <footer className={styles.fuss}>
        <p className={styles.hinweis}>{s(hinweis)}</p>
        {ergebnis || gespeichert ? (
          <p className={styles.ergebnis}>
            {ergebnis ? s("Ergebnis: ") : s("Gespeichert: ")}
            {task.status}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
