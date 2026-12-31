import { describe, expect, it } from "vitest";
import {
  ACTIVITY_AUTOSTART_MS,
  ACTIVITY_TURN_MS,
  activityCanStart,
  advanceActivity,
  createActivityRoom,
  endActivityGame,
  joinActivity,
  publicActivity,
  removeActivityPlayer,
  setActivityFigur,
  setActivityTurnMs,
  startActivity,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const T0 = 1_700_000_000_000;

function tvRoom(): ActivityRoom {
  const room = createActivityRoom(TV, "1234", T0);
  return { ...room, players: [], hostId: TV.id };
}

function twoTeams(): ActivityRoom {
  let room = tvRoom();
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, SELINA, T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
  return room;
}

describe("Lobby-Kern: TV leitet, Handys füllen die Teams", () => {
  it("TV öffnet leer, zwei Handys landen in zwei Teams, Start nach 3 s von selbst", () => {
    let room = tvRoom();
    expect(activityCanStart(room)).toBe(false);
    room = joinActivity(room, NICO, T0);
    expect(room.players.find((p) => p.id === NICO.id)?.teamId).toBe("t1");
    expect(activityCanStart(room)).toBe(false);
    room = joinActivity(room, SELINA, T0 + 100);
    expect(room.players.find((p) => p.id === SELINA.id)?.teamId).toBe("t2");
    // Zwei Spieler in zwei Teams: der Countdown startet sofort, auch ohne „Fertig“.
    expect(room.nextAt).toBe(T0 + 100 + ACTIVITY_AUTOSTART_MS);
    room = setActivityFigur(room, NICO.id, "funke", "messing", T0 + 100);
    expect(room.nextAt).toBe(T0 + 100 + ACTIVITY_AUTOSTART_MS);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0 + 100);
    expect(room.nextAt).toBe(T0 + 100 + ACTIVITY_AUTOSTART_MS);
    const started = advanceActivity(room, T0 + 100 + ACTIVITY_AUTOSTART_MS);
    expect(started.phase).toBe("spiel");
  });

  it("TV wählt Runden und Zugzeit; die Zugzeit gilt für den Zug", () => {
    let room = twoTeams();
    room = startActivity(room, TV.id, T0, () => 0.5);
    expect(room.turnMs).toBe(ACTIVITY_TURN_MS);
    // In der Lobby wählbar:
    let lobby = createActivityRoom(TV, "5555", T0);
    lobby = { ...lobby, players: [] };
    lobby = joinActivity(lobby, NICO, T0);
    lobby = joinActivity(lobby, SELINA, T0);
    lobby = setActivityFigur(lobby, NICO.id, "funke", "messing", T0);
    lobby = setActivityFigur(lobby, SELINA.id, "feder", "licht", T0);
    lobby = setActivityTurnMs(lobby, TV.id, 45, T0);
    expect(lobby.turnMs).toBe(45_000);
    expect(() => setActivityTurnMs(lobby, NICO.id, 45, T0)).toThrow();
    expect(() => setActivityTurnMs(lobby, TV.id, 30, T0)).toThrow();
    const quick = startActivity(lobby, TV.id, T0);
    expect(quick.turnEndsAt).toBe(T0 + 45_000);
    expect(publicActivity(quick, "tv", T0).turnMs).toBe(45_000);
  });

  it("Trennen entfernt eine Person und bricht den Countdown ab, wenn ein Team leer wird", () => {
    let room = twoTeams();
    expect(room.nextAt).not.toBeNull();
    room = removeActivityPlayer(room, SELINA.id, T0 + 200);
    expect(room.players.map((p) => p.id)).toEqual([NICO.id]);
    expect(room.nextAt).toBeNull();
    expect(activityCanStart(room)).toBe(false);
    // Ein neues Handy füllt das leere Team und der Countdown beginnt neu.
    room = joinActivity(room, SELINA, T0 + 300);
    expect(room.players.find((p) => p.id === SELINA.id)?.teamId).toBe("t2");
    expect(room.nextAt).toBe(T0 + 300 + ACTIVITY_AUTOSTART_MS);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0 + 300);
    expect(room.nextAt).toBe(T0 + 300 + ACTIVITY_AUTOSTART_MS);
  });

  it("der TV beendet die Partie vorzeitig mit Endstand", () => {
    let room = twoTeams();
    room = startActivity(room, TV.id, T0);
    const ended = endActivityGame(room, TV.id, T0 + 5000);
    expect(ended.phase).toBe("ergebnis");
    expect(ended.finished).toBe(true);
    expect(ended.term).toBeNull();
    expect(ended.nextAt).toBeNull();
    expect(() => endActivityGame(room, NICO.id, T0 + 5000)).toThrow();
  });

  it("eine geschlossene Lobby nimmt niemanden mehr auf", () => {
    const room = { ...twoTeams(), closed: true };
    expect(() => joinActivity(room, { id: "p:lukas", name: "Lukas", guest: false }, T0 + 500)).toThrow();
  });
});
