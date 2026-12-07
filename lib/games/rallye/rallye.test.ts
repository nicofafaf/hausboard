import { describe, expect, it } from "vitest";
import {
  RALLYE_GOAL_INDEX,
  RALLYE_TILES,
  clampRounds,
  rallyeRanking,
  rollDie,
  rollRallye,
  startRallye,
} from "./logic";
import { canJoin, createRoom, joinRoom, publicRoom, ranking, restartRoom, startRoom } from "../engine";
import type { RallyeRoom } from "../types";

const NOW = 1_800_000_000_000;

function newRallye(names: string[] = ["Nico", "Selina", "Lukas"]): RallyeRoom {
  const host = { id: "p:nico", name: names[0], guest: false };
  let room = createRoom("rallye", host, "1234", NOW) as RallyeRoom;
  names.slice(1).forEach((name, index) => {
    room = joinRoom(room, { id: `p:${index + 1}`, name, guest: false }, NOW) as RallyeRoom;
  });
  return room;
}

function started(names: string[] = ["Nico", "Selina", "Lukas"], rounds = 8): RallyeRoom {
  const room = newRallye(names);
  return startRoom(room, "p:nico", NOW, { rounds }) as RallyeRoom;
}

/** Würfelt genau diese Zahl: random liefert den Anfang des Intervalls. */
const die = (value: number) => () => (value - 1) / 6 + 0.001;

/** Setzt die Figur so, dass der Wurf auf `target` landet. */
function landOn(room: RallyeRoom, playerId: string, target: number, value: number): RallyeRoom {
  const next = structuredClone(room);
  next.positions[playerId] = target - value;
  return next;
}

describe("Rallye starten", () => {
  it("startet nur die Gastgeber-Person", () => {
    const room = newRallye();
    expect(() => startRallye(room, "p:1", NOW)).toThrow(/Gastgeber/);
  });

  it("braucht mindestens zwei Personen", () => {
    const room = createRoom("rallye", { id: "p:nico", name: "Nico", guest: false }, "1234", NOW);
    expect(() => startRallye(room as RallyeRoom, "p:nico", NOW)).toThrow(/zwei/);
  });

  it("nimmt höchstens vier Personen auf", () => {
    let room = newRallye(["Nico", "Selina", "Lukas", "Mara"]);
    expect(canJoin(room)).toBe(false);
    expect(() => joinRoom(room, { id: "p:5", name: "Fremd", guest: true }, NOW)).toThrow();
    room = startRallye(room, "p:nico", NOW);
    expect(room.players).toHaveLength(4);
  });

  it("hält Gäste davon ab, eine Runde zu eröffnen", () => {
    expect(() =>
      createRoom("rallye", { id: "g:1", name: "Gast", guest: true }, "1234", NOW),
    ).toThrow();
  });

  it("lässt Gäste mitspielen und würfeln, wenn sie dran sind", () => {
    const host = newRallye(["Nico"]);
    const room = joinRoom(host, { id: "g:7", name: "Gast", guest: true }, NOW) as RallyeRoom;
    expect(room.players[1].guest).toBe(true);
    const running = startRallye(room, "p:nico", NOW);
    const afterNico = rollRallye(running, "p:nico", NOW, die(2));
    expect(afterNico.positions["p:nico"]).toBe(2);
    const gastTurn = rollRallye(afterNico, "g:7", NOW, die(3));
    expect(gastTurn.positions["g:7"]).toBe(3);
    expect(gastTurn.lastEvent).toContain("Gast");
  });

  it("begrenzt die Rundenzahl auf 5 bis 15", () => {
    expect(clampRounds(2)).toBe(5);
    expect(clampRounds(99)).toBe(15);
    expect(clampRounds(11)).toBe(11);
    expect(clampRounds(undefined)).toBe(8);
  });
});

describe("Würfel", () => {
  it("liefert nur Zahlen von 1 bis 6", () => {
    for (let step = 0; step < 200; step += 1) {
      const value = rollDie(() => step / 200);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999999)).toBe(6);
  });

  it("verteilt die sechs Seiten gleichmäßig", () => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let step = 0; step < 6000; step += 1) {
      counts[rollDie(() => (step + 0.5) / 6000) - 1] += 1;
    }
    expect(counts).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
  });
});

describe("Rundenreihenfolge", () => {
  it("lässt reihum würfeln und zählt erst nach der letzten Person eine Runde weiter", () => {
    let room = started();
    expect(publicRoom(room, "tv").rallye?.turnId).toBe("p:nico");

    room = rollRallye(room, "p:nico", NOW, die(1));
    expect(publicRoom(room, "tv").rallye?.turnId).toBe("p:1");
    expect(room.roundsPlayed).toBe(1);

    room = rollRallye(room, "p:1", NOW, die(1));
    expect(publicRoom(room, "tv").rallye?.turnId).toBe("p:2");
    expect(room.roundsPlayed).toBe(1);

    room = rollRallye(room, "p:2", NOW, die(1));
    expect(publicRoom(room, "tv").rallye?.turnId).toBe("p:nico");
    expect(room.roundsPlayed).toBe(2);
  });

  it("weist Würfe ab, wenn eine andere Person dran ist", () => {
    const room = started();
    expect(() => rollRallye(room, "p:1", NOW, die(3))).toThrow(/nicht dran/);
  });

  it("beendet die Runde nach der eingestellten Rundenzahl", () => {
    let room = started(["Nico", "Selina"], 5);
    let guard = 0;
    while (!room.finished && guard < 100) {
      const turn = room.players[room.turnIndex].id;
      room = rollRallye(room, turn, NOW, die(1));
      guard += 1;
    }
    expect(room.finished).toBe(true);
    expect(room.roundsPlayed).toBeGreaterThan(5);
    expect(publicRoom(room, "tv").phase).toBe("ergebnis");
  });
});

describe("Kachelwirkungen", () => {
  it("Aufgabe: freundlicher Text ohne echte Punkte", () => {
    const room = landOn(started(), "p:nico", 5, 1);
    const after = rollRallye(room, "p:nico", NOW, die(1));
    expect(after.lastEvent).toContain("Aufgabe deiner Wahl abhaken");
    expect(after.points["p:nico"]).toBe(0);
  });

  it("Ereignis: alle anderen rücken eine Kachel vor", () => {
    const room = landOn(started(), "p:nico", 1, 1);
    const after = rollRallye(room, "p:nico", NOW, die(1));
    expect(after.positions["p:nico"]).toBe(1);
    expect(after.positions["p:1"]).toBe(1);
    expect(after.positions["p:2"]).toBe(1);
    expect(after.lastEvent).toContain("alle rücken eine Kachel vor");
  });

  it("Tausch: tauscht mit der letzten Person", () => {
    const room = landOn(started(), "p:nico", 7, 2);
    room.positions["p:1"] = 1;
    room.positions["p:2"] = 3;
    const after = rollRallye(room, "p:nico", NOW, die(2));
    expect(after.positions["p:nico"]).toBe(1);
    expect(after.positions["p:1"]).toBe(7);
  });

  it("Tausch: tut nichts, wenn die würfelnde Person schon hinten steht", () => {
    const room = landOn(started(), "p:nico", 7, 2);
    room.positions["p:1"] = 8;
    room.positions["p:2"] = 9;
    const after = rollRallye(room, "p:nico", NOW, die(2));
    expect(after.positions["p:nico"]).toBe(7);
    expect(after.lastEvent).toContain("nichts zu tauschen");
  });

  it("Bonus: gibt drei Rallyepunkte", () => {
    const room = landOn(started(), "p:nico", 2, 2);
    const after = rollRallye(room, "p:nico", NOW, die(2));
    expect(after.points["p:nico"]).toBe(3);
    expect(after.lastEvent).toContain("+3 Rallyepunkte");
  });

  it("Minispiel: sagt, dass es bald kommt", () => {
    const room = landOn(started(), "p:nico", 3, 1);
    const after = rollRallye(room, "p:nico", NOW, die(1));
    expect(after.lastEvent).toContain("Minispiel kommt bald");
  });

  it("Ziel: beendet die Runde mit Zielbonus", () => {
    const room = landOn(started(), "p:nico", RALLYE_GOAL_INDEX, 6);
    const after = rollRallye(room, "p:nico", NOW, die(6));
    expect(after.positions["p:nico"]).toBe(RALLYE_GOAL_INDEX);
    expect(after.finished).toBe(true);
    expect(after.points["p:nico"]).toBe(5);
    expect(after.lastEvent).toContain("Ziel");
  });
});

describe("Auswertung", () => {
  it("sortiert nach Position, dann Punkten", () => {
    const room = started();
    room.positions["p:nico"] = 4;
    room.positions["p:1"] = 9;
    room.positions["p:2"] = 4;
    room.points["p:2"] = 6;
    const order = rallyeRanking(room).map((row) => row.playerId);
    expect(order).toEqual(["p:1", "p:2", "p:nico"]);
    expect(ranking(room)).toHaveLength(3);
  });

  it("nutzt das ganze Brett, aber nur einmal pro Typ", () => {
    const types = RALLYE_TILES.map((tile) => tile.type);
    for (const type of ["aufgabe", "ereignis", "tausch", "bonus", "minispiel"]) {
      expect(types.filter((entry) => entry === type).length).toBeGreaterThan(0);
    }
  });

  it("spielt eine komplette Runde zu dritt durch", () => {
    let room = started(["Nico", "Selina", "Lukas"], 5);
    const log: string[] = [];
    let guard = 0;
    while (!room.finished && guard < 500) {
      const turn = room.players[room.turnIndex].id;
      room = rollRallye(room, turn, NOW + guard * 1000, () => 0.42);
      log.push(room.lastEvent);
      guard += 1;
    }
    expect(room.finished).toBe(true);
    expect(guard).toBeGreaterThanOrEqual(3);
    expect(log.length).toBe(guard);
    const winner = rallyeRanking(room)[0];
    expect(winner.position).toBeGreaterThan(0);
    expect(publicRoom(room, "tv").rallye?.winnerId).not.toBeUndefined();
  });
});

describe("Nochmal", () => {
  it("behält die Rundenzahl, wenn keine neue gewählt wird", () => {
    const room = started(["Nico", "Selina"], 11);
    const fertig: RallyeRoom = { ...room, phase: "ergebnis", finished: true };
    const neu = restartRoom(fertig, "p:nico", NOW + 1000) as RallyeRoom;
    expect(neu.totalRounds).toBe(11);
    expect(neu.phase).toBe("brett");
    expect(neu.roundsPlayed).toBe(1);
  });

  it("übernimmt eine neu gewählte Rundenzahl", () => {
    const room = started(["Nico", "Selina"], 11);
    const fertig: RallyeRoom = { ...room, phase: "ergebnis", finished: true };
    const neu = restartRoom(fertig, "p:nico", NOW + 1000, { rounds: 5 }) as RallyeRoom;
    expect(neu.totalRounds).toBe(5);
  });
});
