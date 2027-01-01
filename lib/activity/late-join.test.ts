import { describe, expect, it } from "vitest";
import {
  createActivityRoom,
  endActivityGame,
  joinActivity,
  publicActivity,
  returnBoardToLobby,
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

function lobby(): ActivityRoom {
  let room = createActivityRoom(TV, "4321", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  return joinActivity(room, NICO, T0);
}

describe("Activity: Beitritt nur in der Lobby", () => {
  it("lehnt ein neues Handy während der Partie ruhig ab und legt niemanden an", () => {
    const room = laufendePartie();
    expect(() => joinActivity(room, CLARA, T0 + 5000)).toThrow(
      "Warte, bis die Runde zu Ende ist.",
    );
    expect(room.players.map((player) => player.id)).toEqual([NICO.id, BEN.id]);
    expect(publicActivity(room, "play", T0 + 5000, CLARA.id).me).toBeNull();
    // Wer schon dabei ist, bleibt auch nach dem Neuladen dieselbe Person.
    const reload = joinActivity(room, NICO, T0 + 5100);
    expect(reload.players.map((player) => player.id)).toEqual([NICO.id, BEN.id]);
  });

  it("sperrt Figur, Farbe und Teamwechsel während der Partie", () => {
    const room = laufendePartie();
    expect(() => setActivityFigur(room, NICO.id, "kompass", "rost", T0 + 5100)).toThrow(
      /Lobby/,
    );
    expect(() => setActivityTeam(room, NICO.id, "t2", T0 + 5200)).toThrow(/Lobby/);
    // Auch in der Team-Partie gilt: Teamwechsel nur in der Lobby.
    expect(() => setActivityTeam({ ...room, party: true }, NICO.id, "t2", T0 + 5300)).toThrow(
      /Lobby/,
    );
  });

  it("öffnet die Lobby nach dem Rundenende und nimmt sofort auf", () => {
    const room = laufendePartie();
    const ended = endActivityGame(room, TV.id, T0 + 6000);
    expect(ended.phase).toBe("ergebnis");
    expect(() => joinActivity(ended, CLARA, T0 + 6100)).toThrow(/beendet/);
    const opened = returnBoardToLobby(ended, TV.id, T0 + 7000);
    expect(opened.phase).toBe("lobby");
    const joined = joinActivity(opened, CLARA, T0 + 7100);
    const clara = joined.players.find((player) => player.id === CLARA.id);
    expect(clara).toMatchObject({ name: "Clara", punkte: 0, feld: 0, bereit: false });
    expect(clara?.teamId).toBe("t1");
    expect(joined.players).toHaveLength(3);
    const ready = setActivityFigur(joined, CLARA.id, "kompass", "rost", T0 + 7200);
    expect(ready.players.find((player) => player.id === CLARA.id)).toMatchObject({
      figur: "kompass",
      farbe: "rost",
      bereit: true,
    });
  });

  it("vergibt Gastnamen in der Lobby eindeutig und legt dasselbe Handy nicht doppelt an", () => {
    const room = lobby();
    const first = joinActivity(room, { id: "g:gast-a", name: "Gast", guest: true }, T0);
    const second = joinActivity(first, { id: "g:gast-b", name: "Gast", guest: true }, T0 + 100);
    expect(second.players.map((player) => player.name)).toEqual(["Nico", "Gast", "Gast 2"]);
    const reload = joinActivity(second, { id: "g:gast-a", name: "Gast", guest: true }, T0 + 200);
    expect(reload.players).toHaveLength(3);
  });
});
