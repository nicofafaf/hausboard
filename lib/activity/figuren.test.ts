import { describe, expect, it } from "vitest";
import { isAvatarSeed } from "@/lib/avatar";
import {
  ACTIVITY_FARBEN,
  ACTIVITY_FIGUREN,
  activityFarbeForIndex,
  activityFigurForIndex,
  activityFigurSeed,
  isActivityFarbe,
  isActivityFigur,
} from "./figuren";
import {
  activityCanStart,
  createActivityRoom,
  joinActivity,
  publicActivity,
  setActivityFigur,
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
  return { ...room, players: [], hostId: TV.id, hold: true };
}

describe("Activity: sechs Figuren und sechs Farbtöne", () => {
  it("hat sechs gültige, unterschiedliche Figuren mit Avatar-Seed", () => {
    expect(ACTIVITY_FIGUREN).toHaveLength(6);
    const keys = new Set(ACTIVITY_FIGUREN.map((figur) => figur.key));
    const seeds = new Set(ACTIVITY_FIGUREN.map((figur) => figur.seed));
    expect(keys.size).toBe(6);
    expect(seeds.size).toBe(6);
    for (const figur of ACTIVITY_FIGUREN) {
      expect(figur.label.length).toBeGreaterThan(0);
      expect(isAvatarSeed(figur.seed)).toBe(true);
      expect(activityFigurSeed(figur.key)).toBe(figur.seed);
    }
    expect(isActivityFigur("funke")).toBe(true);
    expect(isActivityFigur("gibt-es-nicht")).toBe(false);
    expect(activityFigurSeed("gibt-es-nicht")).toBe(ACTIVITY_FIGUREN[0]!.seed);
  });

  it("hat sechs gedämpfte Farben mit Namen und ohne Blau oder Neon", () => {
    expect(ACTIVITY_FARBEN.map((farbe) => farbe.label)).toEqual([
      "Messing",
      "Licht",
      "Grau",
      "Rost",
      "Moos",
      "Sand",
    ]);
    const hexes = new Set(ACTIVITY_FARBEN.map((farbe) => farbe.hex));
    expect(hexes.size).toBe(6);
    for (const farbe of ACTIVITY_FARBEN) {
      expect(isActivityFarbe(farbe.key)).toBe(true);
      expect(farbe.hex).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(isActivityFarbe("blau" as string)).toBe(false);
    expect(activityFarbeForIndex(0)).toBe("messing");
    expect(activityFarbeForIndex(6)).toBe("messing");
    expect(activityFigurForIndex(6)).toBe(activityFigurForIndex(0));
  });
});

describe("Activity: Figur, Farbe und Bereit", () => {
  it("setzt Figur und Farbe und macht die Person fertig", () => {
    let room = tvLobby();
    room = joinActivity(room, NICO, T0);
    room = joinActivity(room, SELINA, T0);
    expect(room.players.every((player) => player.bereit === false)).toBe(true);
    // Zwei Spieler in zwei Teams sind auch ohne „Fertig“ schon startbar.
    expect(activityCanStart(room)).toBe(true);

    room = setActivityFigur(room, NICO.id, "kompass", "rost", T0 + 10);
    expect(activityCanStart(room)).toBe(true);
    room = setActivityFigur(room, SELINA.id, "laterne", "moos", T0 + 20);
    expect(activityCanStart(room)).toBe(true);

    const nico = room.players.find((player) => player.id === NICO.id)!;
    expect(nico).toMatchObject({ figur: "kompass", farbe: "rost", bereit: true });
    expect(room.hold).toBe(true);
    expect(room.nextAt).toBeNull();

    const tv = publicActivity(room, "tv", T0 + 30);
    const tvNico = tv.players.find((player) => player.id === NICO.id)!;
    expect(tvNico).toMatchObject({ figur: "kompass", farbe: "rost", bereit: true });
    const selinaHandy = publicActivity(room, "play", T0 + 30, SELINA.id);
    expect(selinaHandy.me).toMatchObject({
      figur: "laterne",
      farbe: "moos",
      bereit: true,
    });
  });

  it("weist unbekannte Figuren, Farben und fremde Personen ab", () => {
    let room = tvLobby();
    room = joinActivity(room, NICO, T0);
    expect(() => setActivityFigur(room, NICO.id, "unbekannt", "messing", T0)).toThrow(
      /Figur/,
    );
    expect(() => setActivityFigur(room, NICO.id, "funke", "blau" as never, T0)).toThrow(/Farbe/);
    expect(() => setActivityFigur(room, SELINA.id, "funke", "messing", T0)).toThrow();
  });

  it("lässt Spätkommer in der Lobby noch einsteigen und Figur wählen", () => {
    let room = tvLobby();
    room = joinActivity(room, NICO, T0);
    room = joinActivity(room, SELINA, T0);
    room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
    expect(activityCanStart(room)).toBe(true);

    const late = joinActivity(room, LUKAS, T0 + 100);
    expect(late.players.find((player) => player.id === LUKAS.id)).toMatchObject({
      bereit: false,
    });
    const readyLate = setActivityFigur(late, LUKAS.id, "kiesel", "sand", T0 + 200);
    expect(readyLate.players.find((player) => player.id === LUKAS.id)).toMatchObject({
      figur: "kiesel",
      farbe: "sand",
      bereit: true,
    });
    expect(activityCanStart(readyLate)).toBe(true);
  });

  it("lässt während der Partie niemanden Figur und Farbe ändern, Spätkommer spielen mit", () => {
    let room = tvLobby();
    room = joinActivity(room, NICO, T0);
    room = joinActivity(room, SELINA, T0);
    room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
    const started = startActivity(room, TV.id, T0 + 100, () => 0.5);
    expect(() => setActivityFigur(started, NICO.id, "tinte", "grau", T0 + 200)).toThrow(
      /Lobby/,
    );
    const joined = joinActivity(started, LUKAS, T0 + 200);
    const lukas = joined.players.find((player) => player.id === LUKAS.id)!;
    expect(lukas.bereit).toBe(true);
    expect(isActivityFigur(lukas.figur)).toBe(true);
    expect(isActivityFarbe(lukas.farbe)).toBe(true);
  });
});
