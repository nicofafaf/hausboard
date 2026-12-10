/**
 * Proberunde am TV für das Flaggschiff: Ansage, echte Runde mit allen,
 * „Nochmal üben“ / „Jetzt echt spielen“, Überspringen – ohne Taler, Rekord,
 * Album oder Einfluss auf das Spiel.
 */
import { describe, expect, it } from "vitest";
import { createRoom, joinRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  advanceFamilieParty,
  decideFamiliePartyPractice,
  offerFamiliePartyLobbySchleuse,
  practiceFamiliePartyMinigame,
  startFamiliePartyMinigame,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

function lobby(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8181", T, { maxPlayers: 4 });
  return joinRoom(base, selina, T + 1) as FamiliePartyRoom;
}

function coins(room: FamiliePartyRoom): Record<string, number> {
  return { ...(room.coins ?? {}) };
}

describe("Proberunde Schleusen-Wärter", () => {
  it("bietet die echte Bühne in der Lobby an, ohne Runde in der Historie", () => {
    const offered = offerFamiliePartyLobbySchleuse(lobby(), T + 10, () => 0.4);
    const game = offered.minigame;
    expect(game?.gameId).toBe("schleuse-horkheim");
    expect(game?.status).toBe("angebot");
    expect(game?.practiceOffer).toBe(true);
    expect(game?.fieldId).toBe("lobby");
    expect(offered.minigameHistory ?? []).toEqual([]);
    expect(offered.minigameRound).toBe(0);
  });

  it("läuft mit allen als Übung, ohne Taler, Rekord oder Album", () => {
    const offered = offerFamiliePartyLobbySchleuse(lobby(), T + 10, () => 0.1);
    const before = coins(offered);
    const practice = decideFamiliePartyPractice(offered, nico.id, "ueben", T + 20);
    expect(practice.minigame?.status).toBe("uebung");
    const run = practice.minigame!.practiceRun!;
    expect(run.practice).toBe(true);
    expect(run.players.map((player) => player.name)).toEqual(["Nico", "Selina"]);

    const done = advanceFamilieParty(practice, run.endsAt + 1);
    expect(done.minigame?.practiceResult).not.toBeNull();
    expect(done.minigame?.scores).toEqual({});
    expect(done.minigame?.awards).toEqual({});
    expect(done.minigameAlbum ?? []).toEqual([]);
    expect(coins(done)).toEqual(before);
  });

  it("antwortet auf die Bestätigung mit „Nochmal üben“ und dem Weg zurück", () => {
    const offered = offerFamiliePartyLobbySchleuse(lobby(), T + 10, () => 0.1);
    const practice = decideFamiliePartyPractice(offered, nico.id, "ueben", T + 20);
    const run = practice.minigame!.practiceRun!;
    const done = advanceFamilieParty(practice, run.endsAt + 1);

    const again = practiceFamiliePartyMinigame(done, nico.id, "nochmal", run.endsAt + 2);
    expect(again.minigame?.status).toBe("uebung");
    expect(again.minigame?.practiceRun).not.toBeNull();
    expect(again.minigame?.practiceResult).toBeNull();

    const back = practiceFamiliePartyMinigame(done, nico.id, "weiter", run.endsAt + 2);
    expect(back.phase).toBe("lobby");
    expect(back.minigame).toBeNull();
  });

  it("startet nach der Proberunde auf Wunsch die echte Runde", () => {
    const field = startFamiliePartyMinigame(
      lobby(),
      "event",
      T + 10,
      () => 0.2,
      "feld",
      "schleuse-horkheim",
      { practice: true },
    );
    expect(field.minigame?.status).toBe("angebot");
    const before = coins(field);
    const offerEnds = field.minigame!.offerEndsAt ?? T + 16;
    const practice = decideFamiliePartyPractice(field, nico.id, "ueben", offerEnds - 200);
    const run = practice.minigame!.practiceRun!;
    const done = advanceFamilieParty(practice, run.endsAt + 1);

    const real = practiceFamiliePartyMinigame(done, nico.id, "weiter", run.endsAt + 2);
    expect(real.minigame?.status).toBe("wetten");
    expect(real.minigame?.gameId).toBe("schleuse-horkheim");
    expect(real.minigame?.run.practice).toBe(false);
    expect(real.minigame!.run.endsAt - real.minigame!.run.countdownEndsAt).toBe(45_000);
    expect(coins(real)).toEqual(before);
    expect(real.minigameAlbum ?? []).toEqual([]);
  });

  it("lässt die Gastgeber-Person die Proberunde überspringen", () => {
    const field = startFamiliePartyMinigame(
      lobby(),
      "event",
      T + 10,
      () => 0.2,
      "feld",
      "schleuse-horkheim",
      { practice: true },
    );
    const offerEnds = field.minigame!.offerEndsAt ?? T + 16;
    const practice = decideFamiliePartyPractice(field, nico.id, "ueben", offerEnds - 200);
    const before = coins(practice);
    const skipped = practiceFamiliePartyMinigame(practice, nico.id, "ueberspringen", offerEnds + 100);
    expect(skipped.minigame?.status).toBe("wetten");
    expect(coins(skipped)).toEqual(before);
    expect(() =>
      practiceFamiliePartyMinigame(practice, selina.id, "ueberspringen", offerEnds + 100),
    ).toThrow();
  });
});
