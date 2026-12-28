import { describe, expect, it } from "vitest";
import {
  ACTIVITY_AUTOSTART_MS,
  ACTIVITY_TEAM_COLOR,
  activityCanStart,
  addActivityTeam,
  advanceActivity,
  createActivityRoom,
  deleteActivityTeam,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityRounds,
  setActivityTeam,
  startActivity,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function tvLobby(): ActivityRoom {
  const room = createActivityRoom(TV, "1234", T0);
  return { ...room, players: [] };
}

function withTeam(room: ActivityRoom, player: { id: string; name: string; guest: boolean }, teamId: string) {
  const joined = setActivityTeam(joinActivity(room, player, T0), player.id, teamId, T0);
  // Figur und Farbe wählen: erst „Fertig“ macht die Person bereit.
  return setActivityFigur(joined, player.id, "funke", "messing", T0);
}

describe("Teams frei verwalten", () => {
  it("fügt beliebig viele Teams hinzu: Team 3 bis Team 8, jede Farbe aus der Palette", () => {
    let room = addActivityTeam(tvLobby(), TV.id, T0);
    expect(room.teams.map((team) => team.name)).toEqual(["Team Messing", "Team Licht", "Team 3"]);
    for (let count = 4; count <= 8; count += 1) {
      room = addActivityTeam(room, TV.id, T0);
      expect(room.teams.at(-1)!.name).toBe(`Team ${count}`);
    }
    expect(room.teams).toHaveLength(8);
    expect(room.totalTurns).toBe(8 * room.totalRounds);
    expect(room.hold).toBe(true);
    for (const team of room.teams) {
      expect(Object.values(ACTIVITY_TEAM_COLOR)).toContain(ACTIVITY_TEAM_COLOR[team.color]);
    }
    expect(() => addActivityTeam(room, NICO.id, T0)).toThrow();
  });

  it("benennt ein Team um und die neue Farbe steht auch am TV", () => {
    let room = withTeam(tvLobby(), NICO, "t1");
    room = setActivityRounds(room, TV.id, 3, T0);
    const publicTeam = publicActivity(room, "tv", T0).teams[0]!;
    expect(publicTeam.color).toBe("messing");
    expect(ACTIVITY_TEAM_COLOR[publicTeam.color]).toBe("#c9a227");
  });

  it("löscht ein Team: Personen landen im kleinsten Team, niemand wird getrennt", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    room = addActivityTeam(room, TV.id, T0);
    room = addActivityTeam(room, TV.id, T0);
    room = withTeam(room, SELINA, "t3");
    room = withTeam(room, LUKAS, "t3");
    expect(room.teams).toHaveLength(4);
    const next = deleteActivityTeam(room, TV.id, "t3", T0 + 100);
    expect(next.teams.map((team) => team.id)).toEqual(["t1", "t2", "t4"]);
    expect(next.players.map((player) => player.id).sort()).toEqual([NICO.id, SELINA.id, LUKAS.id].sort());
    // Team Licht (0) und Team 4 (0) sind frei; die beiden aus Team 3 füllen sie auf.
    expect(next.players.find((player) => player.id === SELINA.id)?.teamId).toBe("t2");
    expect(next.players.find((player) => player.id === LUKAS.id)?.teamId).toBe("t4");
    expect(next.totalTurns).toBe(3 * next.totalRounds);
    expect(next.teams.every((team) => team.id !== "t3")).toBe(true);
  });

  it("behält mindestens zwei Teams und lässt nur den TV löschen", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    expect(() => deleteActivityTeam(room, TV.id, "t2", T0)).toThrow(/zwei Teams/);
    room = addActivityTeam(room, TV.id, T0);
    expect(() => deleteActivityTeam(room, NICO.id, "t3", T0)).toThrow();
    expect(deleteActivityTeam(room, TV.id, "t3", T0).teams).toHaveLength(2);
  });

  it("leere Teams verschwinden beim Start von selbst, zwei besetzte genügen", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    room = addActivityTeam(room, TV.id, T0);
    room = addActivityTeam(room, TV.id, T0);
    room = withTeam(room, SELINA, "t4");
    expect(room.teams).toHaveLength(4);
    // Der TV hat Teams verwaltet: kein selbsttätiger Start, erst sein Start.
    expect(activityCanStart(room)).toBe(true);
    expect(room.hold).toBe(true);
    expect(room.nextAt).toBeNull();
    const started = startActivity(room, TV.id, T0);
    expect(started.phase).toBe("spiel");
    expect(started.teams.map((team) => team.id)).toEqual(["t1", "t4"]);
    expect(started.totalTurns).toBe(2 * started.totalRounds);
    expect(started.players).toHaveLength(2);
  });

  it("startet von selbst, sobald der TV die Teams nicht mehr verwaltet", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    room = withTeam(room, SELINA, "t2");
    expect(room.nextAt).toBe(T0 + ACTIVITY_AUTOSTART_MS);
    room = addActivityTeam(room, TV.id, T0 + 10);
    expect(room.hold).toBe(true);
    expect(room.nextAt).toBeNull();
    room = { ...room, hold: false };
    const again = setActivityTeam(room, SELINA.id, "t2", T0 + 100);
    expect(again.nextAt).toBe(T0 + 100 + ACTIVITY_AUTOSTART_MS);
    expect(advanceActivity(again, again.nextAt!).phase).toBe("spiel");
  });

  it("behält drei besetzte Teams beim Start", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    room = addActivityTeam(room, TV.id, T0);
    room = addActivityTeam(room, TV.id, T0);
    room = withTeam(room, SELINA, "t4");
    room = withTeam(room, LUKAS, "t3");
    const started = startActivity(room, TV.id, T0);
    expect(started.teams.map((team) => team.id)).toEqual(["t1", "t3", "t4"]);
    expect(started.totalTurns).toBe(3 * started.totalRounds);
  });

  it("Teamwechsel am Handy hält den Countdown aktuell", () => {
    let room = tvLobby();
    room = withTeam(room, NICO, "t1");
    room = withTeam(room, SELINA, "t2");
    expect(room.nextAt).not.toBeNull();
    // Selina wechselt zu Nico: nur noch ein Team besetzt, der Countdown stoppt.
    room = setActivityTeam(room, SELINA.id, "t1", T0 + 50);
    expect(room.nextAt).toBeNull();
    expect(activityCanStart(room)).toBe(false);
    // Ein Tipp zurück ins Team Licht startet den Countdown neu.
    room = setActivityTeam(room, SELINA.id, "t2", T0 + 100);
    expect(room.nextAt).toBe(T0 + 100 + ACTIVITY_AUTOSTART_MS);
    expect(activityCanStart(room)).toBe(true);
  });
});
