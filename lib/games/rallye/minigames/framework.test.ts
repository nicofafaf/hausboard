import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../../engine";
import { advanceRallye, rallyeMinigameInput, rollRallye } from "../logic";
import type { RallyeRoom } from "../../types";
import {
  MINIGAME_MAX_PER_SECOND,
  MINIGAME_RESULT_MS,
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  minigameAnzeige,
  pointsForResult,
} from "./framework";

const NOW = 1_800_000_000_000;
const PLAYERS = [
  { id: "p:a", name: "Nico" },
  { id: "p:b", name: "Selina" },
];

function rallye(): RallyeRoom {
  const host = { id: "p:a", name: "Nico", guest: false };
  let room = createRoom("rallye", host, "1234", NOW) as RallyeRoom;
  room = joinRoom(room, { id: "p:b", name: "Selina", guest: false }, NOW) as RallyeRoom;
  return startRoom(room, "p:a", NOW, { rounds: 8 }) as RallyeRoom;
}

/** Würfelt genau diese Zahl. */
const die = (value: number) => () => (value - 1) / 6 + 0.001;

describe("Rahmen einer Minispiel-Runde", () => {
  it("startet mit Ankündigung, spielt, wertet aus und kehrt aufs Brett zurück", () => {
    const room = rallye();
    room.positions["p:a"] = 2;
    room.minigameIndex = 0; // Schnelltippen

    let next = advance0(room, NOW, die(1));
    expect(next.phase).toBe("minispiel_ankuendigung");
    expect(next.minigame?.id).toBe("schnelltippen");
    const startAt = next.nextAt!;
    expect(startAt).toBe(NOW + 3000);

    next = advanceRallye(next, startAt);
    expect(next.phase).toBe("minispiel");

    next = applyInput(next, "p:a", { kind: "tap" }, startAt + 500);

    next = advanceRallye(next, startAt + 10_000);
    expect(next.phase).toBe("minispiel_ergebnis");
    expect(next.minigameResult?.rows[0].playerId).toBe("p:a");

    next = advanceRallye(next, startAt + 10_000 + MINIGAME_RESULT_MS);
    expect(next.phase).toBe("brett");
    expect(next.minigame).toBeNull();
    expect(next.players[next.turnIndex].id).toBe("p:b");
  });

  it("zeigt Ankündigung und Countdown über die öffentliche Sicht", () => {
    const room = rallye();
    room.positions["p:a"] = 2;
    const announced = advance0(room, NOW, die(1));
    const view = publicRoom(announced, "tv", NOW);
    expect(view.rallye?.minigame?.title).toBe("Schnelltippen");
    expect(view.rallye?.minigame?.auftrag).toContain("zehn Sekunden");
    expect(view.rallye?.minigame?.endsAt).toBeGreaterThan(NOW);
    expect(view.rallye?.minigame?.players).toHaveLength(2);
  });
});

describe("Serverseitige Auswertung", () => {
  it("zählt nur Eingaben, die der Server selbst verbucht", () => {
    const run = beginMinigame("schnelltippen", PLAYERS, () => 0.5, NOW);
    const afterFive = [0, 1, 2, 3, 4].reduce(
      (current, step) => applyMinigameInput(current, "p:a", { kind: "tap" }, NOW + step * 40),
      run,
    );
    const result = evaluateMinigame(afterFive, NOW + 10_000);
    const mine = result.rows.find((row) => row.playerId === "p:a")!;
    expect(mine.score).toBe(5);
    expect(afterFive.accepted).toBe(5);
  });

  it("ignoriert Eingaben außerhalb der Spielzeit", () => {
    const run = beginMinigame("schnelltippen", PLAYERS, () => 0.5, NOW);
    expect(() => applyMinigameInput(run, "p:a", { kind: "tap" }, NOW - 1)).toThrow();
    expect(() => applyMinigameInput(run, "p:a", { kind: "tap" }, NOW + 10_001)).toThrow();
    expect(() => applyMinigameInput(run, "p:fremd", { kind: "tap" }, NOW + 10)).toThrow();
  });

  it("begrenzt auf 15 Eingaben pro Sekunde", () => {
    const run = beginMinigame("schnelltippen", PLAYERS, () => 0.5, NOW);
    let current = run;
    for (let step = 0; step < 20; step += 1) {
      current = applyMinigameInput(current, "p:a", { kind: "tap" }, NOW + step * 30);
    }
    expect(current.accepted).toBe(MINIGAME_MAX_PER_SECOND);
    expect(current.rejected).toBe(5);
    expect(evaluateMinigame(current, NOW + 10_000).rows[0].score).toBe(15);
  });

  it("wertet Gleichstand als geteilten ersten Platz", () => {
    const run = beginMinigame("schnelltippen", PLAYERS, () => 0.5, NOW);
    const result = evaluateMinigame(run, NOW + 10_000);
    expect(result.tiedTop).toBe(true);
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 2 });
  });
});

describe("Wippe", () => {
  it("zählt mittige Zeit und ignoriert Tippen außerhalb des Spiels", () => {
    const run = beginMinigame("wippe", PLAYERS, () => 0.5, NOW);
    let current = run;
    for (let step = 0; step < 20; step += 1) {
      current = applyMinigameInput(
        current,
        "p:a",
        { kind: step % 2 === 0 ? "left" : "right" },
        NOW + step * 400,
      );
    }
    const rows = minigameAnzeige(current, NOW + 8_000);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveProperty("position");
    const result = evaluateMinigame(current, NOW + 15_000);
    expect(result.rows.every((row) => row.score >= 0)).toBe(true);
  });

  it("lässt Neigen als Eingabe zu", () => {
    const run = beginMinigame("wippe", PLAYERS, () => 0.5, NOW);
    const nudged = applyMinigameInput(run, "p:a", { kind: "tilt", value: 0.8 }, NOW + 100);
    expect(nudged.accepted).toBe(1);
    expect(minigameAnzeige(nudged, NOW + 200)[0].velocity).not.toBe(0);
  });
});

describe("Punkte und Rückkehr aufs Brett", () => {
  it("gibt 2 und 1 Punkt, dann zieht die nächste Person", () => {
    const room = rallye();
    room.positions["p:a"] = 2;
    room.minigameIndex = 0;
    const announced = advance0(room, NOW, die(1));
    const startAt = announced.nextAt!;
    const playing = advanceRallye(announced, startAt);
    let current = playing;
    for (let step = 0; step < 4; step += 1) {
      current = applyInput(current, "p:a", { kind: "tap" }, startAt + 300 + step * 100);
    }
    current = applyInput(current, "p:b", { kind: "tap" }, startAt + 400);

    const scored = advanceRallye(current, startAt + 10_000);
    expect(scored.points["p:a"]).toBe(2);
    expect(scored.points["p:b"]).toBe(1);

    const back = advanceRallye(scored, startAt + 10_000 + MINIGAME_RESULT_MS);
    expect(back.phase).toBe("brett");
    expect(back.players[back.turnIndex].id).toBe("p:b");
    expect(back.nextAt).toBeNull();
  });

  it("spielt die Wippe als zweites Minispiel einer Partie", () => {
    const room = rallye();
    room.positions["p:a"] = 2;
    room.minigameIndex = 1;
    const announced = advance0(room, NOW, die(1));
    expect(announced.minigame?.id).toBe("wippe");
  });
});

/** Würfelt einmal für die Person, die dran ist. */
function advance0(room: RallyeRoom, now: number, random: () => number): RallyeRoom {
  return rollRallye(room, room.players[room.turnIndex].id, now, random);
}

function applyInput(
  room: RallyeRoom,
  playerId: string,
  input: Parameters<typeof applyMinigameInput>[2],
  at: number,
): RallyeRoom {
  return rallyeMinigameInput(room, playerId, input, at);
}
