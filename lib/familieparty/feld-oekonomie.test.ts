import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { BOARD_NODES } from "./board-graph";
import {
  FAMILIE_PARTY_FIELD_COIN_CAP,
  FAMILIE_PARTY_START_COINS,
  advanceFamilieParty,
  applyFamiliePartyField,
  buyFamiliePartyItem,
  rollFamilieParty,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

function newRoom() {
  let room = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, selina, T + 1);
  return startRoom(room, nico.id, T + 3) as FamiliePartyRoom;
}

/** Setzt einen sauberen Zug auf das Feld vor `index` und würfelt Eins. */
function landOn(base: FamiliePartyRoom, index: number): FamiliePartyRoom {
  const node = BOARD_NODES[index];
  const next = structuredClone(base);
  next.turnIndex = 0;
  next.turnEndsAt = 0;
  next.junctionEndsAt = 0;
  next.nextAt = null;
  next.zoll = null;
  next.encounter = null;
  next.duel = null;
  next.minigame = null;
  next.junction = null;
  next.routeChoices[nico.id] = null;
  next.lastField = null;
  next.coins = Object.fromEntries(next.players.map((player) => [player.id, 20]));
  next.keys = Object.fromEntries(
    next.players.map((player) => [player.id, { haus: 0, golden: 0, rostig: 0 }]),
  );
  if (node.effect.kind === "gabelung") {
    next.positions[nico.id] = BOARD_NODES[index - 1].id;
    next.phase = "wurf";
    return rollFamilieParty(next, nico.id, T + 10, () => 0);
  }
  next.positions[nico.id] = node.id;
  next.phase = "feld";
  applyFamiliePartyField(next, nico.id, T + 10);
  return next;
}

function changed(room: FamiliePartyRoom): boolean {
  const field = room.lastField;
  return Boolean(
    (field && (field.coinDelta !== 0 || field.keyDelta !== 0 || field.card !== null)) ||
      room.zoll ||
      room.encounter ||
      room.duel ||
      room.junction,
  );
}

describe("FamilieParty – Feld-Ökonomie", () => {
  it("lässt kein Feld ohne sichtbare Wirkung", () => {
    for (const node of BOARD_NODES) {
      const room = landOn(newRoom(), node.index);
      const field = room.lastField;
      expect(field, node.id).not.toBeNull();
      expect(field!.fieldId, node.id).toBe(node.id);
      expect(field!.reward, `${node.id}: ${field!.reward}`).toBeTruthy();
      expect(field!.reward, node.id).not.toMatch(/Feld ausgelöst/);
      expect(changed(room), `${node.id}: ${field!.reward}`).toBe(true);
    }
  });

  it("nennt auf jedem Feld die Zahl oder die Entscheidung im Satz", () => {
    for (const node of BOARD_NODES) {
      const room = landOn(newRoom(), node.index);
      const field = room.lastField!;
      const zahlOderWahl =
        /\d/.test(field.reward ?? "") ||
        field.card !== null ||
        field.kind === "normal" ||
        field.kind === "event" ||
        field.kind === "zoll";
      expect(zahlOderWahl, `${node.id}: ${field.reward}`).toBe(true);
    }
  });

  it("deckelt den Talergewinn eines einzelnen Feldes", () => {
    const room = landOn(newRoom(), 2);
    expect(room.lastField!.coinDelta).toBeLessThanOrEqual(FAMILIE_PARTY_FIELD_COIN_CAP);
    expect(FAMILIE_PARTY_FIELD_COIN_CAP).toBe(6);

    // Letzte Runde doppelt und hinten: roh wären es 8 Taler.
    const hinten = newRoom();
    hinten.round = hinten.totalRounds - 1;
    hinten.positions[nico.id] = BOARD_NODES[2].id;
    hinten.phase = "feld";
    hinten.coins[nico.id] = 0;
    hinten.coins[selina.id] = 30;
    applyFamiliePartyField(hinten, nico.id, T + 10);
    expect(hinten.lastField!.coinDelta).toBe(FAMILIE_PARTY_FIELD_COIN_CAP);
  });

  it("bindet den Kauf an ein Shopfeld und nimmt Taler wieder aus dem Spiel", () => {
    const start = newRoom();
    expect(() => buyFamiliePartyItem(start, nico.id, "fahrkarte", T + 10)).toThrow(/Shopfeld/);

    const amShop = structuredClone(start);
    amShop.positions[nico.id] = "local-weindorf";
    const bought = buyFamiliePartyItem(amShop, nico.id, "fahrkarte", T + 10);
    expect(bought.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS - 5);
    expect(bought.inventory[nico.id]).toContain("fahrkarte");
    expect(() => buyFamiliePartyItem(bought, nico.id, "taschenlampe", T + 11)).toThrow(
      /schon gekauft/,
    );
  });

  it("startet am Duellfeld ein Duell und gibt danach den Zug weiter", () => {
    const room = landOn(newRoom(), 6);
    expect(room.duel).toMatchObject({
      challengerId: nico.id,
      targetId: selina.id,
      stake: 2,
    });
    expect(room.phase).toBe("feld");
    expect(room.encounter).toBeNull();

    const frist = room.duel!.readyEndsAt;
    let after = advanceFamilieParty(room, frist + 21_000);
    after = advanceFamilieParty(after, frist + 25_000);
    expect(after.duel).toBeNull();
    expect(after.lastDuel).not.toBeNull();
    expect(after.lastDuel?.outcome).toBe("aufgabe");
    expect(after.turnIndex).toBe(1);
    expect(after.phase).toBe("wurf");
  });
});
