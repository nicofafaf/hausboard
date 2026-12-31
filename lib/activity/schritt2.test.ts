import { describe, expect, it } from "vitest";
import { ACTIVITY_MOVE_STEP_MS } from "./brett-bewegung";
import {
  ACTIVITY_BLITZ_TURN_MS,
  ACTIVITY_BLITZ_ZIEL_INDEX,
  ACTIVITY_OFFEN_MS,
  ACTIVITY_SPIELZEITEN,
  ACTIVITY_TURN_OPTIONS,
  activityBeginneZug,
  activityBrettLaengeForRoom,
  activityZielIndex,
  advanceActivity,
  createActivityRoom,
  errateActivity,
  finishBoardCard,
  joinActivity,
  publicActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityModus,
  setActivitySpielzeit,
  setActivityTeam,
  setActivityTurnMs,
  startBoardActivity,
  voteActivityJury,
  waehleRisiko,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;
const die = (wert: number) => () => (wert - 0.5) / 6;
const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function lobby(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  return room;
}

function teamFeld(room: ActivityRoom, teamId: string, feld: number): ActivityRoom {
  return { ...room, teams: room.teams.map((team) => (team.id === teamId ? { ...team, feld } : team)) };
}

describe("Activity Schritt 2: Spielzeit statt Rundenlimit", () => {
  it("wählt 20/40/60 min und stellt die Brettlänge auf 18/32/48 Felder", () => {
    expect(ACTIVITY_SPIELZEITEN).toEqual([20, 40, 60]);
    let room = lobby();
    expect(room.spielzeitMin).toBe(40);
    expect(room.brettLaenge).toBe(32);
    room = setActivitySpielzeit(room, TV.id, 20, T0);
    expect(room.spielzeitMin).toBe(20);
    expect(room.brettLaenge).toBe(18);
    expect(activityZielIndex(room)).toBe(17);
    room = setActivitySpielzeit(room, TV.id, 60, T0);
    expect(room.brettLaenge).toBe(48);
    expect(activityZielIndex(room)).toBe(47);
    expect(publicActivity(room, "tv", T0).spielzeitMin).toBe(60);
    expect(publicActivity(room, "tv", T0).brettLaenge).toBe(48);
    expect(() => setActivitySpielzeit(room, NICO.id, 20, T0)).toThrow();
    expect(() => setActivitySpielzeit(room, TV.id, 30, T0)).toThrow();
  });

  it("hält Zugzeit und Spielzeit getrennt: 45/60/90 s bleiben wählbar", () => {
    expect(ACTIVITY_TURN_OPTIONS).toEqual([45, 60, 90]);
    let room = lobby();
    expect(room.turnMs).toBe(60_000);
    room = setActivityTurnMs(room, TV.id, 90, T0);
    room = setActivitySpielzeit(room, TV.id, 20, T0);
    expect(room.turnMs).toBe(90_000);
    expect(room.brettLaenge).toBe(18);
    const started = startBoardActivity(room, TV.id, T0 + 1000);
    expect(started.turnMs).toBe(90_000);
    expect(started.brettLaenge).toBe(18);
  });

  it("spielt die 18er-Schlange bis Ziel Feld 18 und bewegt das Team", () => {
    let room = startBoardActivity(setActivitySpielzeit(lobby(), TV.id, 20, T0), TV.id, T0 + 1000);
    expect(room.brettLaenge).toBe(18);
    expect(room.players.every((player) => player.feld === 0)).toBe(true);
    room = teamFeld(room, "t1", 15);
    const now = T0 + 5000;
    room = rollBoardActivity(room, NICO.id, now, die(6));
    expect(room.move).toMatchObject({ from: 15, to: 17, die: 6 });
    room = advanceActivity(room, room.move!.endsAt);
    expect(room.phase).toBe("ergebnis");
    expect(room.winnerPlayerId).toBe(NICO.id);
    expect(room.teams.find((team) => team.id === "t1")?.feld).toBe(17);
    expect(room.teams.find((team) => team.id === "t2")?.feld).toBe(0);
    expect(publicActivity(room, "tv", T0 + 9000).schlusszug?.sieger).toBe("Wettmeister");
  });

  it("spielt die 48er-Schlange bis Ziel Feld 48", () => {
    let room = startBoardActivity(setActivitySpielzeit(lobby(), TV.id, 60, T0), TV.id, T0 + 1000);
    expect(room.brettLaenge).toBe(48);
    expect(activityZielIndex(room)).toBe(47);
    room = teamFeld(room, "t1", 44);
    room = rollBoardActivity(room, NICO.id, T0 + 5000, die(5));
    expect(room.move).toMatchObject({ from: 44, to: 47, die: 5 });
    room = advanceActivity(room, room.move!.endsAt);
    expect(room.phase).toBe("ergebnis");
    expect(room.teams.find((team) => team.id === "t1")?.feld).toBe(47);
    expect(room.teams.find((team) => team.id === "t2")?.feld).toBe(0);
  });

  it("löst die Offene Runde an den Offene-Runde-Feldern jeder Länge aus", () => {
    for (const [min, feld] of [
      [20, 14],
      [40, 29],
      [60, 42],
    ] as const) {
      let room = lobby();
      room = setActivityModus(room, TV.id, "klassik", T0);
      room = setActivitySpielzeit(room, TV.id, min, T0);
      room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
      room = teamFeld(room, "t1", feld);
      room = activityBeginneZug(room, T0 + 1200);
      expect(room.step).toBe("offen");
      room = advanceActivity(room, T0 + 1200 + ACTIVITY_OFFEN_MS);
      expect(room.offeneRunde).toBe(true);
      expect(room.termPunkte).toBe(6);
      expect(publicActivity(room, "tv", T0 + 1300).feldart).toBe("doppel");
    }
    let room = lobby();
    room = setActivityModus(room, TV.id, "klassik", T0);
    room = setActivitySpielzeit(room, TV.id, 20, T0);
    room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
    room = teamFeld(room, "t1", 5);
    room = activityBeginneZug(room, T0 + 1200);
    expect(room.step).toBe("risiko");
    expect(room.offeneRunde).toBe(false);
  });

  it("bewegt in Klassik Teams statt einzelner Personen", () => {
    let room = lobby();
    room = setActivityModus(room, TV.id, "klassik", T0);
    room = setActivitySpielzeit(room, TV.id, 40, T0);
    room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
    room = waehleRisiko(room, NICO.id, 4, T0 + 1200, seeded());
    const jury = errateActivity(room, NICO.id, T0 + 1250, room.term!.id);
    const aufgeloest = voteActivityJury(jury, LUKAS.id, "ok", T0 + 1400, room.term!.id);
    expect(aufgeloest.step).toBe("aufloesung");
    room = advanceActivity(aufgeloest, aufgeloest.aufloesung!.endsAt);
    expect(room.teams.find((team) => team.id === "t1")?.feld).toBe(4);
    expect(room.teams.find((team) => team.id === "t1")?.score).toBe(4);
    expect(room.teams.find((team) => team.id === "t2")?.feld).toBe(0);
    expect(room.players.find((player) => player.id === NICO.id)?.feld).toBe(4);
    expect(room.players.find((player) => player.id === LUKAS.id)?.feld).toBe(0);
  });

  it("lässt die Blitz-Party unverändert: 30 s, Ziel Feld 16, eigenes Brett", () => {
    let room = lobby();
    room = setActivitySpielzeit(room, TV.id, 60, T0);
    room = setActivityModus(room, TV.id, "blitz", T0);
    room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
    expect(room.modus).toBe("blitz");
    expect(room.turnMs).toBe(ACTIVITY_BLITZ_TURN_MS);
    expect(activityZielIndex(room)).toBe(ACTIVITY_BLITZ_ZIEL_INDEX);
    expect(activityBrettLaengeForRoom(room)).toBe(32);
    room = teamFeld(room, "t1", 13);
    room = rollBoardActivity(room, NICO.id, T0 + 2000, die(6));
    expect(room.move?.to).toBe(ACTIVITY_BLITZ_ZIEL_INDEX);
    const won = advanceActivity(room, room.move!.endsAt);
    expect(won.phase).toBe("ergebnis");
    expect(won.winnerPlayerId).toBe(NICO.id);
    expect(won.teams.find((team) => team.id === "t1")?.feld).toBe(15);
    expect(ACTIVITY_MOVE_STEP_MS).toBeGreaterThan(0);
  });
});
