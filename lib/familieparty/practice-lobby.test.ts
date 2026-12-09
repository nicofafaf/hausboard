/**
 * Lobby-Übung: eine Katalogkarte zum Ausprobieren, bevor die Partie läuft.
 *
 * Geprüft wird der ganze Weg: Angebot in der Lobby, „Üben“, Durchlauf bis zum
 * Abschluss, unveränderte Taler und kein Rekord – und der Rückweg in die Lobby
 * (nach dem Bestätigen und nach Ablauf des Angebots).
 */
import { describe, expect, it } from "vitest";
import { createRoom, joinRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  advanceFamilieParty,
  decideFamiliePartyPractice,
  offerFamiliePartyLobbyPractice,
  practiceFamiliePartyMinigame,
} from "./logic";
import { implementedCatalogCards } from "./minigames/deck";
import { RACE_CARDS } from "./minigames/race";
import { eveningRecords } from "./records";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

const KATALOG_IDS = new Set(implementedCatalogCards().map((card) => card.id));
const RENNEN_IDS = new Set<string>(RACE_CARDS.map((card) => card.id));

function lobby(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, { maxPlayers: 4 });
  return joinRoom(base, selina, T + 1) as FamiliePartyRoom;
}

function coins(room: FamiliePartyRoom): Record<string, number> {
  return { ...(room.coins ?? {}) };
}

describe("Übungsrunde in der Lobby", () => {
  it("bietet eine Katalogkarte an, keine Legacy-Karte", () => {
    const room = lobby();
    const offered = offerFamiliePartyLobbyPractice(room, T + 10, () => 0.42);

    const game = offered.minigame;
    expect(game).not.toBeNull();
    expect(game!.status).toBe("angebot");
    expect(game!.fieldId).toBe("lobby");
    expect(game!.practiceOffer).toBe(true);
    expect(KATALOG_IDS.has(game!.gameId)).toBe(true);
    expect(offered.phase).toBe("lobby");
    // Eine Lobby-Übung ist keine Runde: kein Eintrag in der Historie.
    expect(offered.minigameHistory ?? []).toEqual([]);
    expect(offered.minigameRound).toBe(0);
    expect(offered.nextAt).toBe(game!.offerEndsAt);
  });

  it("läuft als Übung durch und lässt Taler und Rekorde unberührt", () => {
    const room = lobby();
    const offered = offerFamiliePartyLobbyPractice(room, T + 10, () => 0);
    const before = coins(offered);
    const offerEnds = offered.minigame!.offerEndsAt!;

    const practicing = decideFamiliePartyPractice(offered, nico.id, "ueben", offerEnds - 500);
    const practice = practicing.minigame!;
    expect(practice.status).toBe("uebung");
    expect(practice.practiceRun).not.toBeNull();
    expect(practice.practiceRun!.practice).toBe(true);
    expect(KATALOG_IDS.has(practice.gameId)).toBe(true);

    const doneAt = practice.practiceRun!.endsAt + 1;
    const done = advanceFamilieParty(practicing, doneAt);
    expect(done.minigame!.status).toBe("uebung");
    expect(done.minigame!.practiceResult).not.toBeNull();
    expect(done.minigame!.scores).toEqual({});
    expect(done.minigame!.awards).toEqual({});
    expect(coins(done)).toEqual(before);
    expect(done.minigameHistory ?? []).toEqual([]);
    // Nach dem Abschluss wartet die Übung auf die Gastgeber-Person.
    expect(done.nextAt).toBeNull();
    expect(done.phase).toBe("lobby");
  });

  it("führt nach dem Bestätigen zurück in die Lobby", () => {
    const room = lobby();
    const offered = offerFamiliePartyLobbyPractice(room, T + 10, () => 0.1);
    const offerEnds = offered.minigame!.offerEndsAt!;
    const practicing = decideFamiliePartyPractice(offered, nico.id, "ueben", offerEnds - 500);
    const doneAt = practicing.minigame!.practiceRun!.endsAt + 1;
    const done = advanceFamilieParty(practicing, doneAt);

    const back = practiceFamiliePartyMinigame(done, nico.id, "weiter", doneAt + 1);
    expect(back.phase).toBe("lobby");
    expect(back.minigame).toBeNull();
    expect(back.nextAt).toBeNull();
    expect(back.minigameRound).toBe(0);
  });

  it("räumt das Angebot nach Ablauf ohne Übung ab", () => {
    const room = lobby();
    const offered = offerFamiliePartyLobbyPractice(room, T + 10, () => 0.7);
    const offerEnds = offered.minigame!.offerEndsAt!;
    const timedOut = advanceFamilieParty(offered, offerEnds + 1);

    expect(timedOut.phase).toBe("lobby");
    expect(timedOut.minigame).toBeNull();
    expect(timedOut.nextAt).toBeNull();
    expect(timedOut.lastEvent).toContain("Lobby");
  });
});

describe("Rennen üben in der Lobby", () => {
  it("bietet eine Legacy-Rennstrecke an, keine Katalogkarte", () => {
    const room = lobby();
    const gezogen = new Set<string>();
    RACE_CARDS.forEach((_card, index) => {
      const offered = offerFamiliePartyLobbyPractice(
        room,
        T + 10,
        () => index / RACE_CARDS.length,
        "rennen",
      );
      const game = offered.minigame!;
      expect(game).not.toBeNull();
      expect(game.status).toBe("angebot");
      expect(game.fieldId).toBe("lobby");
      expect(game.practiceOffer).toBe(true);
      expect(RENNEN_IDS.has(String(game.gameId))).toBe(true);
      expect(offered.phase).toBe("lobby");
      expect(offered.minigameHistory ?? []).toEqual([]);
      expect(offered.minigameRound).toBe(0);
      gezogen.add(String(game.gameId));
    });
    // Mindestens eine Strecke ist erreichbar (registriert sind die
    // Legacy-Rennen, die das Framework führt).
    expect(gezogen.size).toBeGreaterThanOrEqual(1);
  });

  it("lässt Taler, Rekorde und Album unberührt", () => {
    const base = createRoom("familieparty", nico, "9099", T, { maxPlayers: 4 });
    const room = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
    const offered = offerFamiliePartyLobbyPractice(room, T + 10, () => 0, "rennen");
    const before = coins(offered);
    const offerEnds = offered.minigame!.offerEndsAt!;

    const practicing = decideFamiliePartyPractice(offered, nico.id, "ueben", offerEnds - 500);
    const practice = practicing.minigame!;
    expect(practice.status).toBe("uebung");
    expect(practice.practiceRun!.practice).toBe(true);
    expect(RENNEN_IDS.has(String(practice.gameId))).toBe(true);

    const doneAt = practice.practiceRun!.endsAt + 1;
    const done = advanceFamilieParty(practicing, doneAt);
    expect(done.minigame!.status).toBe("uebung");
    expect(done.minigame!.practiceResult).not.toBeNull();
    expect(done.minigame!.scores).toEqual({});
    expect(done.minigame!.awards).toEqual({});
    expect(done.minigame!.newRecordIds).toEqual([]);
    expect(done.minigameAlbum ?? []).toEqual([]);
    expect(done.minigameHistory ?? []).toEqual([]);
    expect(eveningRecords("9099")).toEqual([]);
    expect(coins(done)).toEqual(before);

    const back = practiceFamiliePartyMinigame(done, nico.id, "weiter", doneAt + 1);
    expect(back.phase).toBe("lobby");
    expect(back.minigame).toBeNull();
  });
});
