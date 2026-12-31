import { describe, expect, it } from "vitest";
import {
  createActivityRoom,
  errateActivity,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityModus,
  setActivityTeam,
  startBoardActivity,
  waehleRisiko,
  type ActivityRoom,
} from "./engine";
import { ACTIVITY_REGELN } from "./regeln";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };

const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return { ...room, players: room.players.map((player) => ({ ...player, lastSeenAt: at })) };
}

/** Klassik mit zwei Teams: Nico (Team 1) wählt Risiko 4 und hat die Karte. */
function klassikKarte(): { room: ActivityRoom; now: number } {
  let room = createActivityRoom(TV, "4321", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "feder", "licht", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
  const now = T0 + 5000;
  room = waehleRisiko(room, NICO.id, 4, now, seeded());
  expect(room.step).toBe("karte");
  return { room: frisch(room, now + 1000), now };
}

describe("Activity: Klassik-Gegnerwort und Regeln", () => {
  it("Gegnerisches Team bekommt den Begriff im Klassik am eigenen Handy, aber getrennt vom Darsteller-Begriff", () => {
    const { room, now } = klassikKarte();
    const wort = room.term!.term;
    const lukas = publicActivity(room, "play", now + 100, LUKAS.id);
    expect(lukas.term).toBeNull();
    expect(lukas.gegnerTerm?.term).toBe(wort);
    expect(lukas.gegnerTerm?.id).toBe(room.term!.id);

    const nico = publicActivity(room, "play", now + 100, NICO.id);
    expect(nico.term?.term).toBe(wort);
    expect(nico.gegnerTerm).toBeNull();

    const tv = publicActivity(room, "tv", now + 100);
    expect(tv.term).toBeNull();
    expect(tv.gegnerTerm).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(JSON.stringify(wort));
  });

  it("Offene Runde bleibt strikt verdeckt: kein Gegnerwort für andere Handys", () => {
    const { room, now } = klassikKarte();
    const offen = { ...room, offeneRunde: true };
    const lukas = publicActivity(offen, "play", now + 100, LUKAS.id);
    expect(lukas.term).toBeNull();
    expect(lukas.gegnerTerm).toBeNull();
  });

  it("Kein Gegnerwort außerhalb von Klassik oder während der Jury", () => {
    const { room, now } = klassikKarte();
    const solo = { ...room, modus: "solo" as const };
    expect(publicActivity(solo, "play", now + 100, LUKAS.id).gegnerTerm).toBeNull();

    const jury = errateActivity(room, NICO.id, now + 200, room.term!.id);
    const lukas = publicActivity(jury, "play", now + 300, LUKAS.id);
    expect(lukas.gegnerTerm).toBeNull();
  });

  it("Regeltafel nennt alle sechs Bereiche mit den abgesprochenen Inhalten", () => {
    const titel = ACTIVITY_REGELN.map((regel) => regel.titel);
    expect(titel).toEqual(["Zeichnen", "Wörter", "Pantomime", "Beschreiben", "Offene Runde", "Hausregeln"]);
    const text = ACTIVITY_REGELN.map((regel) => regel.text).join(" ");
    expect(text).toContain("Kein Sprechen, keine Gesten, keine Pantomime");
    expect(text).toContain("2 bis 5 Wörtern");
    expect(text).toContain("Das Wort selbst und seine Wortteile nicht nennen");
    expect(text).toContain("nur die erklärende Person");
    expect(text).toContain("falsche Wörter reinrufen");
  });
});
