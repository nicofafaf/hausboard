import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { CITY_FIELDS } from "./board";
import { brettBoardView, feldId, zielFeldId } from "./brett-live";
import { brettFieldWorld } from "./brett-layout";
import { EREIGNIS_KARTEN, ereignisKarte } from "./ereignis-karten";
import { resolveFamiliePartyField, rollFamilieParty } from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };
const ada = { id: "p:ada", name: "Ada", guest: false };

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

function started(players: number): FamiliePartyRoom {
  const seeds = [nico, selina, lukas, ada].slice(0, players);
  const base = createRoom("familieparty", seeds[0], "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 20 },
  });
  let room = base as FamiliePartyRoom;
  for (const player of seeds.slice(1)) {
    room = joinRoom(room, player, T + 1) as FamiliePartyRoom;
  }
  return startRoom(room, seeds[0].id, T + 2) as FamiliePartyRoom;
}

describe("Aussetzen", () => {
  it("hat mindestens eine Karte, die aussetzt", () => {
    const aussetzer = EREIGNIS_KARTEN.filter((karte) => karte.wirkung === "aussetzen");
    expect(aussetzer.length).toBeGreaterThan(0);
    expect(aussetzer[0].text).toContain("aussetzen");
  });

  it("schreibt die Karte in skipTurns und der Kern überspringt den Zug", () => {
    const card = EREIGNIS_KARTEN.findIndex((karte) => karte.wirkung === "aussetzen");
    expect(card).toBeGreaterThanOrEqual(0);
    expect(ereignisKarte(card).wirkung).toBe("aussetzen");

    let room = started(3);
    const erster = room.players[0].id;
    // Vor dem Ereignisfeld parken, damit ein Wurf von 1 dort landet.
    room.positions[erster] = 7;
    room.routeChoices[erster] = "main";
    room.eventDeckIndex = card;

    room = rollFamilieParty(room, erster, T + 10, dieRandom(1));
    expect(room.lastField?.kind).toBe("event");
    expect(room.lastCard?.wirkung).toBe("aussetzen");
    expect(room.skipTurns[erster]).toBe(1);

    // Das Ereignisfeld startet zusätzlich eine Glücksrunde; hier zählt die
    // Karte, also wird die Runde für den Zugabschluss beiseitegelegt.
    room.minigame = null;
    room = resolveFamiliePartyField(room, erster, room.turnEndsAt + 1);
    expect(room.skipTurns[erster]).toBe(1);
  });

  it("überspringt die Person und nennt sie im Zustand", () => {
    let room = started(3);
    const [erster, zweiter, dritter] = room.players.map((player) => player.id);
    room.phase = "feld";
    room.skipTurns = { [zweiter]: 1 };
    room.lastCard = {
      id: "karte-06",
      title: "Zweiradmuseum",
      wirkung: "aussetzen",
      betrag: 1,
      text: "Eine Runde aussetzen.",
    };

    room = resolveFamiliePartyField(room, erster, T + 20);
    expect(room.turnIndex).toBe(2);
    expect(room.players[room.turnIndex].id).toBe(dritter);
    expect(room.lastSkip?.playerId).toBe(zweiter);
    expect(room.lastSkip?.name).toBe("Selina");
    expect(room.lastSkip?.reason).toBe("Zweiradmuseum");
    expect(room.skipTurns[zweiter]).toBe(0);
    expect(room.lastEvent).toContain("setzt aus");
  });

  it("zeigt am Handy den eigenen offenen Aussetzer, am TV den letzten", () => {
    let room = started(3);
    const zweiter = room.players[1].id;
    room.skipTurns = { [zweiter]: 1 };
    room.phase = "feld";
    room = resolveFamiliePartyField(room, room.players[0].id, T + 30);

    const handy = publicRoom(room, "play", T + 31, zweiter).familieparty;
    const andere = publicRoom(room, "play", T + 31, room.players[2].id).familieparty;
    const tv = publicRoom(room, "tv", T + 31).familieparty;

    expect(handy?.skipTurns).toBe(0);
    expect(handy?.lastSkip?.playerId).toBe(zweiter);
    expect(andere?.skipTurns).toBe(0);
    expect(tv?.lastSkip?.name).toBe("Selina");
  });

  it("räumt Aussetzer beim Neustart ab", () => {
    let room = started(2);
    room.skipTurns = { [room.players[0].id]: 2 };
    room.lastSkip = {
      playerId: room.players[0].id,
      name: "Nico",
      reason: "Test",
      rest: 1,
      at: T,
    };
    const base = createRoom("familieparty", nico, "9090", T, {
      maxPlayers: 4,
      familieparty: { durationMin: 20 },
    }) as FamiliePartyRoom;
    let neu = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
    neu = startRoom(neu, nico.id, T + 2) as FamiliePartyRoom;
    expect(neu.skipTurns).toEqual({});
    expect(neu.lastSkip).toBeNull();
  });
});

describe("3D-Brett aus dem Serverstand", () => {
  it("übersetzt Feldindex und Knoten-ID in beide Richtungen", () => {
    expect(CITY_FIELDS).toHaveLength(20);
    CITY_FIELDS.forEach((feld, index) => {
      expect(feldId(index)).toBe(feld.id);
    });
    expect(feldId(-5)).toBe(CITY_FIELDS[0].id);
    expect(feldId(99)).toBe(CITY_FIELDS[19].id);
    expect(zielFeldId()).toBe(CITY_FIELDS[19].id);
  });

  it("setzt Figuren auf ihre echten Felder", () => {
    const view = brettBoardView({
      players: [
        { id: "p:a", name: "Ada" },
        { id: "p:b", name: "Bo" },
      ],
      positions: { "p:a": 3, "p:b": 12 },
      bewegend: null,
      position: null,
      die: null,
      aktivId: "p:a",
    });
    expect(view.players[0].position).toBe(CITY_FIELDS[3].id);
    expect(view.players[1].position).toBe(CITY_FIELDS[12].id);
    expect(view.goal).toBe(CITY_FIELDS[19].id);
    expect(view.activeId).toBe("p:a");
  });

  it("lässt nur die laufende Figur über den Frame-Index wandern", () => {
    const positions = { "p:a": 0, "p:b": 5 };
    const pfad = [1, 2, 3, 4];
    pfad.forEach((index, schritt) => {
      const view = brettBoardView({
        players: [
          { id: "p:a", name: "Ada" },
          { id: "p:b", name: "Bo" },
        ],
        positions,
        bewegend: "p:a",
        position: index,
        die: 4,
        aktivId: "p:a",
      });
      expect(view.players[0].position).toBe(CITY_FIELDS[index].id);
      expect(view.players[1].position).toBe(CITY_FIELDS[5].id);
      expect(schritt).toBeLessThan(pfad.length);
    });
  });

  it("gibt jeder Figur einen Platz auf dem Brett", () => {
    const view = brettBoardView({
      players: [{ id: "p:a", name: "Ada" }],
      positions: { "p:a": 9 },
      bewegend: null,
      position: null,
      die: null,
      aktivId: null,
    });
    const welt = brettFieldWorld(view.players[0].position);
    expect(welt).not.toBeNull();
    expect(Number.isFinite(welt?.x)).toBe(true);
    expect(Number.isFinite(welt?.z)).toBe(true);
  });
});
