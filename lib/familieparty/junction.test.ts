import { describe, expect, it } from "vitest";
import { FAMILIE_PARTY_CATCHUP } from "./logic";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  FAMILIE_PARTY_START_COINS,
  chooseFamiliePartyJunction,
  resolveFamiliePartyField,
  rollFamilieParty,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

function started(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  const joined = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
  return startRoom(joined, nico.id, T + 2) as FamiliePartyRoom;
}

/** Läuft von Weindorf (3) zwei Schritte bis zur Gabelung Stadtpark (4). */
function atStadtpark(): FamiliePartyRoom {
  const room = started();
  room.positions[nico.id] = "local-weindorf";
  room.turnIndex = 0;
  return rollFamilieParty(room, nico.id, T + 10, () => 1 / 6);
}

/** Steht auf Bukowski (15) und würfelt eine Eins. */
function atBukowski(): FamiliePartyRoom {
  const room = started();
  room.positions[nico.id] = "local-bukowski";
  room.turnIndex = 0;
  return rollFamilieParty(room, nico.id, T + 10, () => 0);
}

describe("FamilieParty – Gabelung als Phase", () => {
  it("hält an der Gabelung an und bietet genau zwei Ziele", () => {
    const room = atStadtpark();
    expect(room.phase).toBe("gabelung");
    expect(room.positions[nico.id]).toBe("local-stadtpark");
    expect(room.junction?.remainingSteps).toBe(1);
    expect(room.junction?.options.map((option) => option.to)).toEqual([
      "local-ballei",
      "local-scheuerberg",
    ]);
    expect(room.junction?.options.find((option) => option.to === "local-scheuerberg")?.cost).toBe(2);
  });

  it("nimmt an der Stadtpark-Gabelung den Hauptweg", () => {
    const room = chooseFamiliePartyJunction(atStadtpark(), nico.id, "local-ballei", T + 10_000);
    expect(room.positions[nico.id]).toBe("local-ballei");
    expect(room.phase).toBe("feld");
    expect(room.junction).toBeNull();
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS + 1);
  });

  it("nimmt an der Stadtpark-Gabelung den kurzen Neckarsteg für zwei Taler", () => {
    const room = chooseFamiliePartyJunction(atStadtpark(), nico.id, "local-scheuerberg", T + 10_000);
    expect(room.positions[nico.id]).toBe("local-scheuerberg");
    expect(room.phase).toBe("feld");
    expect(room.lastMove?.shortcut).toContain("Neckarsteg");
    // Kurzer Weg für zwei Taler, dafür der Zoll statt Shop und Duell.
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS - 2);
    expect(room.zoll?.playerId).toBe(nico.id);
  });

  it("bietet an der Bukowski-Gabelung beide Ziele an", () => {
    const room = atBukowski();
    expect(room.junction?.options.map((option) => option.to)).toEqual([
      "taler-runde-horkheim",
      "schluesselfund-rostig",
    ]);
  });

  it("nimmt an der Bukowski-Gabelung den Hauptweg", () => {
    const room = chooseFamiliePartyJunction(atBukowski(), nico.id, "taler-runde-horkheim", T + 10_000);
    expect(room.positions[nico.id]).toBe("taler-runde-horkheim");
    expect(room.phase).toBe("feld");
    // Der lange Weg nimmt den Schlüssel am Steg mit.
    expect(room.keys[nico.id].rostig).toBe(1);
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("nimmt an der Bukowski-Gabelung den Schlüsselfund", () => {
    const room = chooseFamiliePartyJunction(atBukowski(), nico.id, "schluesselfund-rostig", T + 10_000);
    expect(room.positions[nico.id]).toBe("schluesselfund-rostig");
    // Der Wartberg-Pfad kostet zwei Taler und überspringt Schlüssel und Duell.
    expect(room.keys[nico.id].rostig).toBe(0);
    // Drei Taler Fund, zwei Taler Wegkosten, dazu der Aufhol-Bonus.
    expect(room.coins[nico.id]).toBe(
      FAMILIE_PARTY_START_COINS + 3 - 2 + FAMILIE_PARTY_CATCHUP,
    );
  });

  it("lehnt eine doppelte Wahl ab", () => {
    const room = chooseFamiliePartyJunction(atStadtpark(), nico.id, "local-ballei", T + 10_000);
    expect(() => chooseFamiliePartyJunction(room, nico.id, "local-scheuerberg", T + 21)).toThrow(
      /keine Wegwahl/,
    );
  });

  it("lässt nur die aktive Person wählen", () => {
    expect(() => chooseFamiliePartyJunction(atStadtpark(), selina.id, "local-ballei", T + 10_000)).toThrow(
      /aktive Person/,
    );
  });

  it("lehnt ein Ziel ab, das nicht an dieser Gabelung liegt", () => {
    expect(() =>
      chooseFamiliePartyJunction(atStadtpark(), nico.id, "schluesselfund-rostig", T + 10_000),
    ).toThrow(/nicht an dieser Gabelung/);
  });

  it("sperrt Feldabschluss und Würfeln, solange die Wahl offen ist", () => {
    const room = atStadtpark();
    expect(() => resolveFamiliePartyField(room, nico.id, T + 10_000)).toThrow(/kein Feld/);
    expect(() => chooseFamiliePartyJunction(room, nico.id, "local-ballei", T + 10_000)).not.toThrow();
  });

  it("merkt sich die Wahl, wenn die Figur exakt auf der Gabelung landet", () => {
    const room = started();
    room.positions[nico.id] = "local-weindorf";
    room.turnIndex = 0;
    const landed = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(landed.junction?.remainingSteps).toBe(0);
    const chosen = chooseFamiliePartyJunction(landed, nico.id, "local-scheuerberg", T + 10_000);
    expect(chosen.phase).toBe("feld");
    expect(chosen.positions[nico.id]).toBe("local-stadtpark");
    expect(chosen.routeChoices[nico.id]).toBe("local-scheuerberg");
  });

  it("zeigt die offene Wahl der aktiven Person und dem TV, nicht den anderen", () => {
    const room = atStadtpark();
    expect(publicRoom(room, "play", T, nico.id).familieparty?.junction?.playerId).toBe(nico.id);
    expect(publicRoom(room, "play", T, selina.id).familieparty?.junction).toBeNull();
    expect(publicRoom(room, "tv", T).familieparty?.junction?.playerId).toBe(nico.id);
  });
});
