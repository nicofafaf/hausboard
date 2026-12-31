import { describe, expect, it } from "vitest";
import {
  createActivityRoom,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityTeam,
  startActivity,
  type ActivityRoom,
} from "./engine";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const BEN = { id: "g:ben", name: "Ben", guest: true };
const CLARA = { id: "g:clara", name: "Clara", guest: true };

/** Laufende Team-Partie mit Nico (Team 1) und Ben (Team 2). */
function laufendePartie(): ActivityRoom {
  let room = createActivityRoom(TV, "4321", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, BEN, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, BEN.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, BEN.id, "feder", "licht", T0);
  room = startActivity(room, TV.id, T0 + 1000);
  expect(room.phase).toBe("spiel");
  return room;
}

describe("Activity: später Beitritt mitten in der Partie", () => {
  it("nimmt sofort als Spieler auf, mit freier Figur/Farbe, 0 Punkten und Team", () => {
    const room = laufendePartie();
    const late = joinActivity(room, CLARA, T0 + 5000);
    const clara = late.players.find((player) => player.id === CLARA.id);
    expect(clara).toMatchObject({ name: "Clara", punkte: 0, feld: 0, bereit: true, lateJoin: true });
    expect(clara?.figur).toBe("kiesel");
    expect(clara?.farbe).toBe("grau");
    expect(clara?.teamId).toBe("t1");
    const me = publicActivity(late, "play", T0 + 5000, CLARA.id).me;
    expect(me?.lateJoin).toBe(true);
    expect(me?.punkte).toBe(0);
    expect(me?.isPresenter).toBe(false);
  });

  it("Figur, Farbe und Team lassen sich danach in einem Schritt ändern", () => {
    const room = joinActivity(laufendePartie(), CLARA, T0 + 5000);
    const figur = setActivityFigur(room, CLARA.id, "kompass", "rost", T0 + 5100);
    expect(figur.players.find((player) => player.id === CLARA.id)).toMatchObject({
      figur: "kompass",
      farbe: "rost",
      lateJoin: true,
    });
    const team = setActivityTeam(figur, CLARA.id, "t2", T0 + 5200);
    expect(team.players.find((player) => player.id === CLARA.id)?.teamId).toBe("t2");
    // Wer schon vor der Partie dabei war, bleibt beim Figurenwechsel geschützt.
    expect(() => setActivityFigur(laufendePartie(), NICO.id, "kompass", "rost", T0 + 5300)).toThrow();
  });

  it("vergibt Gastnamen eindeutig und legt dasselbe Handy nicht doppelt an", () => {
    const room = laufendePartie();
    const first = joinActivity(room, { id: "g:gast-a", name: "Gast", guest: true }, T0 + 5000);
    const second = joinActivity(first, { id: "g:gast-b", name: "Gast", guest: true }, T0 + 5100);
    expect(second.players.map((player) => player.name)).toEqual(["Nico", "Ben", "Gast", "Gast 2"]);
    const reload = joinActivity(second, { id: "g:gast-a", name: "Gast", guest: true }, T0 + 5200);
    expect(reload.players).toHaveLength(4);
  });
});
