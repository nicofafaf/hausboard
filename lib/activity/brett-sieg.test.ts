import { describe, expect, it } from "vitest";
import { ACTIVITY_MOVE_STEP_MS } from "./brett-bewegung";
import {
  activityCanStart,
  advanceActivity,
  createActivityRoom,
  endActivityGame,
  joinActivity,
  publicActivity,
  restartBoardActivity,
  returnBoardToLobby,
  rollBoardActivity,
  setActivityFigur,
  setActivityTeam,
  startBoardActivity,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function lobby(rounds = 2): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  return room;
}

const die = (wert: number) => () => (wert - 0.5) / 6;

function setFeld(room: ActivityRoom, playerId: string, feld: number, punkte?: number): ActivityRoom {
  const teamId = room.players.find((player) => player.id === playerId)?.teamId ?? "t1";
  return {
    ...room,
    teams: room.teams.map((team) =>
      team.id === teamId ? { ...team, feld, score: punkte === undefined ? team.score : punkte } : team,
    ),
    players: room.players.map((player) =>
      player.id === playerId
        ? { ...player, feld, punkte: punkte === undefined ? player.punkte : punkte }
        : player,
    ),
  };
}

/** Lukas steht auf Feld 28 (Index 27), Nico hat 1 Punkt; Lukas würfelt eine 5. */
function lukasOvershoot(): { room: ActivityRoom; now: number } {
  let room = startBoardActivity(lobby(), TV.id, T0 + 1000);
  room = setFeld(room, NICO.id, 2, 1);
  room = setFeld(room, LUKAS.id, 27, 0);
  // Lukas ist in Lobby-Reihenfolge der zweite Spieler; für den Wurf direkt am Zug.
  room = { ...room, turnPlayerId: LUKAS.id, teamId: "t2" };
  const now = T0 + 5000;
  let next = rollBoardActivity(room, LUKAS.id, now, die(5));
  expect(next.move).toMatchObject({ from: 27, to: 31, die: 5 });
  expect(next.move!.endsAt).toBe(now + 4 * ACTIVITY_MOVE_STEP_MS);
  // Überschuss: 27 + 5 = 32, das Ziel (Index 31) wird überschritten.
  next = advanceActivity(next, next.move!.endsAt);
  return { room: next, now: next.move?.endsAt ?? now + 4 * ACTIVITY_MOVE_STEP_MS };
}

describe("Activity: Abschluss und Sieg (Baustein 6)", () => {
  it("Lukas überschreitet mit einer 5 das Ziel und gewinnt sofort", () => {
    const { room } = lukasOvershoot();
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.step).toBeNull();
    expect(room.die).toBeNull();
    expect(room.move).toBeNull();
    expect(room.turnPlayerId).toBeNull();
    expect(room.winnerPlayerId).toBe(LUKAS.id);
    expect(room.winnerIds).toEqual([LUKAS.id]);
    expect(room.players.find((player) => player.id === LUKAS.id)?.feld).toBe(31);
    expect(room.players.find((player) => player.id === NICO.id)?.feld).toBe(2);

    const tv = publicActivity(room, "tv", T0 + 9000);
    expect(tv.phase).toBe("ergebnis");
    expect(tv.winnerPlayerId).toBe(LUKAS.id);
    expect(tv.step).toBeNull();
    expect(tv.move).toBeNull();
    expect(tv.turnPlayerId).toBeNull();
    expect(tv.term).toBeNull();
    expect(tv.players.find((player) => player.name === "Lukas")?.feld).toBe(31);
  });

  it("der Punktestand bleibt die Rangliste, auch wenn der Sieger weniger Punkte hat", () => {
    const { room } = lukasOvershoot();
    const tv = publicActivity(room, "tv", T0 + 9000);
    expect(tv.winnerPlayerId).toBe(LUKAS.id);
    expect(tv.players.find((player) => player.name === "Nico")?.punkte).toBe(1);
    expect(tv.players.find((player) => player.name === "Lukas")?.punkte).toBe(0);
    const rangliste = [...tv.players].sort((a, b) => b.punkte - a.punkte);
    expect(rangliste.map((player) => player.name)).toEqual(["Nico", "Lukas"]);
    expect(rangliste.map((player) => player.punkte)).toEqual([1, 0]);
    expect(tv.winnerTeamIds).toEqual([]);
    expect(tv.tied).toBe(false);
  });

  it("genau auf dem Ziel gewinnt ebenfalls sofort, ohne Feldruhe", () => {
    let room = startBoardActivity(lobby(), TV.id, T0 + 1000);
    room = setFeld(room, NICO.id, 30, 0);
    const now = T0 + 3000;
    let next = rollBoardActivity(room, NICO.id, now, die(1));
    expect(next.move).toMatchObject({ from: 30, to: 31, die: 1 });
    next = advanceActivity(next, next.move!.endsAt);
    expect(next.phase).toBe("ergebnis");
    expect(next.step).toBeNull();
    expect(next.winnerPlayerId).toBe(NICO.id);
    expect(next.players.find((player) => player.id === NICO.id)?.feld).toBe(31);
  });

  it("die Partie startet ohne Rundenlimit mit der gewählten Brettlänge", () => {
    const room = startBoardActivity(lobby(1), TV.id, T0 + 1000);
    expect(room.spielzeitMin).toBe(40);
    expect(room.brettLaenge).toBe(32);
    expect(room.step).toBe("wurf");
    expect(room.turnIndex).toBe(0);
    expect(publicActivity(room, "tv", T0 + 1001).brettLaenge).toBe(32);
  });

  it("Nochmal: dieselben Figuren und Farben, alle auf Start, null Punkte", () => {
    const { room } = lukasOvershoot();
    const vorher = room.players.map((player) => ({
      name: player.name,
      figur: player.figur,
      farbe: player.farbe,
      teamId: player.teamId,
    }));
    const next = restartBoardActivity(room, TV.id, T0 + 10_000, () => 0.5);
    expect(next.phase).toBe("spiel");
    expect(next.step).toBe("wurf");
    expect(next.finished).toBe(false);
    expect(next.closed).toBe(false);
    expect(next.winnerPlayerId).toBeNull();
    expect(next.winnerIds).toEqual([]);
    expect(next.turnIndex).toBe(0);
    expect(next.round).toBe(1);
    expect(next.turnPlayerId).toBe(NICO.id);
    expect(next.teamId).toBe("t1");
    expect(next.deck.length).toBeGreaterThan(0);
    expect(next.term).toBeNull();
    expect(next.presenterId).toBeNull();
    expect(next.move).toBeNull();
    expect(next.die).toBeNull();
    expect(next.event).toBeNull();
    expect(next.turnMs).toBe(room.turnMs);
    expect(next.players.map((player) => ({ name: player.name, figur: player.figur, farbe: player.farbe, teamId: player.teamId }))).toEqual(vorher);
    expect(next.players.every((player) => player.feld === 0 && player.punkte === 0 && player.bereit)).toBe(true);
    expect(next.teams.every((team) => team.score === 0)).toBe(true);
  });

  it("Zur Lobby: dieselben Figuren und Farben, alle bereit, Teams auf null", () => {
    const { room } = lukasOvershoot();
    const vorher = room.players.map((player) => ({
      name: player.name,
      figur: player.figur,
      farbe: player.farbe,
      teamId: player.teamId,
    }));
    const next = returnBoardToLobby(room, TV.id, T0 + 10_000);
    expect(next.phase).toBe("lobby");
    expect(next.step).toBeNull();
    expect(next.hold).toBe(true);
    expect(next.nextAt).toBeNull();
    expect(next.winnerPlayerId).toBeNull();
    expect(next.winnerIds).toEqual([]);
    expect(next.finished).toBe(false);
    expect(next.deck).toEqual([]);
    expect(next.teamId).toBeNull();
    expect(next.turnPlayerId).toBeNull();
    expect(activityCanStart(next)).toBe(true);
    expect(next.players.map((player) => ({ name: player.name, figur: player.figur, farbe: player.farbe, teamId: player.teamId }))).toEqual(vorher);
    expect(next.players.every((player) => player.feld === 0 && player.punkte === 0 && player.bereit)).toBe(true);
    expect(next.teams.every((team) => team.score === 0)).toBe(true);
    const tv = publicActivity(next, "tv", T0 + 10_001);
    expect(tv.phase).toBe("lobby");
    expect(tv.players.every((player) => player.bereit && player.feld === 0 && player.punkte === 0)).toBe(true);
  });

  it("Nochmal und Zur Lobby darf nur der TV, und nur nach dem Ergebnis", () => {
    const running = startBoardActivity(lobby(), TV.id, T0 + 1000);
    expect(() => restartBoardActivity(running, TV.id, T0 + 2000)).toThrow(/läuft noch/);
    expect(() => returnBoardToLobby(running, TV.id, T0 + 2000)).toThrow(/läuft noch/);
    const { room } = lukasOvershoot();
    expect(() => restartBoardActivity(room, NICO.id, T0 + 10_000)).toThrow(/Gastgeber/);
    expect(() => returnBoardToLobby(room, NICO.id, T0 + 10_000)).toThrow(/Gastgeber/);
    expect(() => restartBoardActivity({ ...room, closed: true }, TV.id, T0 + 10_000)).toThrow(/geschlossen/);
    expect(() => returnBoardToLobby({ ...room, closed: true }, TV.id, T0 + 10_000)).toThrow(/geschlossen/);
  });

  it("vorzeitiges Ende lässt den Punktestand stehen, ohne Sieger, und Nochmal startet neu", () => {
    let room = startBoardActivity(lobby(), TV.id, T0 + 1000);
    room = setFeld(room, NICO.id, 2, 1);
    room = rollBoardActivity(room, NICO.id, T0 + 2000, die(3));
    const ended = endActivityGame(room, TV.id, T0 + 2500);
    expect(ended.phase).toBe("ergebnis");
    expect(ended.finished).toBe(true);
    expect(ended.step).toBeNull();
    expect(ended.move).toBeNull();
    expect(ended.turnPlayerId).toBeNull();
    expect(ended.winnerPlayerId).toBeNull();
    expect(ended.players.find((player) => player.name === "Nico")?.punkte).toBe(1);
    const tv = publicActivity(ended, "tv", T0 + 2501);
    expect(tv.phase).toBe("ergebnis");
    expect(tv.winnerPlayerId).toBeNull();
    expect(tv.players.find((player) => player.name === "Nico")?.punkte).toBe(1);
    const neu = restartBoardActivity(ended, TV.id, T0 + 3000);
    expect(neu.phase).toBe("spiel");
    expect(neu.players.every((player) => player.feld === 0 && player.punkte === 0)).toBe(true);
    expect(() => endActivityGame(room, NICO.id, T0 + 2500)).toThrow(/Gastgeber/);
  });
});
