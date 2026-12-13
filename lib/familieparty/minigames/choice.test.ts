import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../../games/engine";
import type { FamiliePartyRoom } from "../../games/types";
import { advanceFamilieParty, chooseFamiliePartyMinigame, rollFamilieParty } from "../logic";
import {
  FAMILY_MINIGAME_IDS,
  FAMILY_MINIGAME_ACTIVE_IDS,
  pickFamilyMinigameChoices,
} from "./framework";
import { FAMILY_MINIGAME_META } from "./catalog";

const T = 1_800_000_000_000;
const anna = { id: "p:anna", name: "Anna", guest: false };
const bert = { id: "p:bert", name: "Bert", guest: false };

function choiceRoom(): FamiliePartyRoom {
  const base = createRoom("familieparty", anna, "8099", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  const joined = joinRoom(base, bert, T + 1) as FamiliePartyRoom;
  const started = startRoom(joined, anna.id, T + 2) as FamiliePartyRoom;
  const atEvent = structuredClone(started);
  atEvent.positions[anna.id] = "local-laube";
  return rollFamilieParty(atEvent, anna.id, T + 10, () => 0);
}

describe("FamilieParty – 1-aus-3-Wahl", () => {
  it("zeigt drei Karten mit drei verschiedenen Formen", () => {
    const choices = pickFamilyMinigameChoices([], () => 0.3);
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((id) => FAMILY_MINIGAME_META[id].form)).size).toBe(3);
    expect(new Set(choices).size).toBe(3);
  });

  it("erzwingt zwei Formen, wenn der Katalog nicht mehr hergibt", () => {
    const choices = pickFamilyMinigameChoices([], () => 0.2, ["hafenlauf", "blitzreaktion"]);
    expect(choices).toHaveLength(2);
    expect(new Set(choices.map((id) => FAMILY_MINIGAME_META[id].form)).size).toBe(2);
  });

  it("startet die Wahl vor dem Angebot und zeigt sie den Zuschauern", () => {
    const room = choiceRoom();
    const game = room.minigame!;
    expect(game.status).toBe("auswahl");
    expect(game.choices).toHaveLength(3);
    expect(game.choices.every((choice) => FAMILY_MINIGAME_ACTIVE_IDS.includes(choice.gameId))).toBe(true);
    expect(game.choiceEndsAt).toBe(T + 10 + 8_000);
    expect(game.chooserId).toBe(anna.id);
    const watch = publicRoom(room, "play", T + 100, "p:outsider");
    expect(watch.familieparty?.minigame?.status).toBe("auswahl");
    expect(watch.familieparty?.minigame?.choices).toHaveLength(3);
    expect(watch.familieparty?.minigame?.title).toBe("Kartenwahl");
    expect(watch.familieparty?.minigame?.phone).toBeNull();
  });

  it("bestätigt eine Wahl unter acht Sekunden ohne zweiten Weg", () => {
    let room = choiceRoom();
    room = chooseFamiliePartyMinigame(room, anna.id, 2, T + 10 + 1_200);
    expect(room.minigame?.status).toBe("angebot");
    expect(room.minigame?.chosenIndex).toBe(2);
    expect(room.minigame?.gameId).toBe(room.minigame?.choices[2].gameId);
    expect(room.minigame?.choiceEndsAt).toBeNull();
    expect(room.minigame?.offerEndsAt).toBe(T + 10 + 1_200 + 6_000);
  });

  it("wählt bei Timeout Karte 1 serverseitig", () => {
    let room = choiceRoom();
    const first = room.minigame!.choices[0].gameId;
    room = advanceFamilieParty(room, T + 10 + 8_000);
    expect(room.minigame?.status).toBe("angebot");
    expect(room.minigame?.chosenIndex).toBe(0);
    expect(room.minigame?.gameId).toBe(first);
  });

  it("hält die Verteilung 41 Zeit, 8 Rennen, 7 Überleben, 12 Schätzen", () => {
    expect(FAMILY_MINIGAME_IDS).toHaveLength(73); // Runde BD: fünf neue Spiele
    const counts: Record<string, number> = {};
    for (const id of FAMILY_MINIGAME_IDS) {
      const form = FAMILY_MINIGAME_META[id].form;
      counts[form] = (counts[form] ?? 0) + 1;
    }
    expect(counts).toEqual({ time: 46, race: 8, survival: 7, estimate: 12 }); // Runde BD: fünf Zeit-Spiele dazu
    // Runde BE: die aktive Auswahl wächst mit der Bibliothek.
    expect(FAMILY_MINIGAME_ACTIVE_IDS.length).toBeGreaterThanOrEqual(26);
    expect(FAMILY_MINIGAME_META.blitzduell.duelCapable).toBe(true);
    expect(FAMILY_MINIGAME_META.blindstopp.duelCapable).toBe(true);
  });
});
