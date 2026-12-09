import { describe, expect, it } from "vitest";
import {
  BOARD_START_COINS,
  chooseBoardJunction,
  createBoardState,
  rollBoardTurn,
  type BoardState,
} from "./board-engine";
import {
  FAMILY_MAX_ITEMS,
  awardFamilyMinigame,
  buyFamilyItem,
  familyMinigameAwards,
  familyShopLockReason,
  useFamilyItem,
} from "./economy-v2";
import {
  FAMILY_ITEMS,
  FAMILY_ITEM_IDS,
  familyItemPrice,
  familyShopOffer,
  type FamilyItemId,
} from "./items-v2";

const seeds = [
  { id: "a", name: "Anna" },
  { id: "b", name: "Ben" },
  { id: "c", name: "Clara" },
  { id: "d", name: "David" },
] as const;

function game(totalRounds = 10): BoardState {
  return createBoardState(seeds.slice(0, 2), { totalRounds });
}

function place(base: BoardState, playerId: string, position: string): BoardState {
  const next = structuredClone(base);
  next.players.find((player) => player.id === playerId)!.position = position;
  return next;
}

function give(base: BoardState, playerId: string, item: FamilyItemId): BoardState {
  const next = structuredClone(base);
  next.players.find((player) => player.id === playerId)!.items.push(item);
  return next;
}

describe("FamilieParty – Items und Wirtschaft", () => {
  it("hat zehn eindeutige Items mit den freigegebenen Preisen", () => {
    expect(FAMILY_ITEMS).toHaveLength(10);
    expect(new Set(FAMILY_ITEM_IDS).size).toBe(10);
    const prices = Object.fromEntries(FAMILY_ITEMS.map((item) => [item.id, item.price]));
    expect(prices).toEqual({
      wurfglueck: 5,
      doppelwurf: 10,
      chaoswuerfel: 5,
      rueckenwind: 5,
      weiche: 10,
      nachtarmband: 5,
      schild: 5,
      tausch: 15,
      diebeshandschuh: 10,
      aussetzer: 10,
    });
    expect(familyItemPrice("tausch")).toBe(15);
  });

  it("zieht drei verschiedene Shop-Karten", () => {
    const offer = familyShopOffer(() => 0.42);
    expect(offer).toHaveLength(3);
    expect(new Set(offer).size).toBe(3);
    expect(offer.every((id) => FAMILY_ITEM_IDS.includes(id))).toBe(true);
    expect(familyShopOffer(() => 0.42)).toEqual(offer);
  });

  it("zahlt Minispiel-Taler nach Spielerzahl und verdoppelt in den letzten fünf Runden", () => {
    expect(familyMinigameAwards(4)).toEqual([10, 5, 3, 1]);
    expect(familyMinigameAwards(3)).toEqual([10, 5, 2]);
    expect(familyMinigameAwards(2)).toEqual([10, 4]);
    expect(familyMinigameAwards(4, true)).toEqual([20, 10, 6, 2]);

    const four = createBoardState(seeds, { totalRounds: 10 });
    four.round = 6;
    const result = awardFamilyMinigame(four, ["a", "b", "c", "d"]);
    expect(result.doubled).toBe(true);
    expect(result.awards).toEqual({ a: 20, b: 10, c: 6, d: 2 });
    expect(result.state.players.map((player) => player.coins)).toEqual([30, 20, 16, 12]);
  });

  it("verkauft nur am Shop, einmal pro Runde und höchstens drei Items", () => {
    let shop = place(game(), "a", "local-weindorf");
    shop.players[0].coins = 100;
    expect(familyShopLockReason(shop, "a")).toBeNull();
    shop = buyFamilyItem(shop, "a", "wurfglueck");
    expect(shop.players[0].coins).toBe(95);
    expect(shop.players[0].items).toEqual(["wurfglueck"]);
    expect(() => buyFamilyItem(shop, "a", "schild")).toThrow(/schon gekauft/);

    shop.round += 1;
    shop = buyFamilyItem(shop, "a", "schild");
    shop.round += 1;
    shop = buyFamilyItem(shop, "a", "tausch");
    expect(shop.players[0].items).toHaveLength(FAMILY_MAX_ITEMS);
    shop.round += 1;
    expect(() => buyFamilyItem(shop, "a", "chaoswuerfel")).toThrow(/Gepäck voll/);

    const notShop = game();
    expect(() => buyFamilyItem(notShop, "a", "wurfglueck")).toThrow(/Shopfeld/);
    expect(() => buyFamilyItem(notShop, "a", "gibtsnicht")).toThrow(/nicht/);
  });

  it("wendet Wurfglück, Doppelwurf und Chaoswürfel vor dem Wurf an", () => {
    let lucky = give(game(), "a", "wurfglueck");
    lucky = useFamilyItem(lucky, "a", "wurfglueck");
    lucky = rollBoardTurn(lucky, "a", () => 0.99);
    expect(lucky.lastRoll?.die).toBe(7);
    expect(lucky.players[0].rollBonus).toBe(0);

    let double = give(game(), "a", "doppelwurf");
    const rolls = [0, 0.99];
    double = useFamilyItem(double, "a", "doppelwurf");
    double = rollBoardTurn(double, "a", () => rolls.shift() ?? 0);
    expect(double.lastRoll?.die).toBe(6);

    let chaos = give(game(), "a", "chaoswuerfel");
    chaos = useFamilyItem(chaos, "a", "chaoswuerfel");
    chaos = rollBoardTurn(chaos, "a", () => 0.99);
    expect(chaos.lastRoll?.die).toBe(10);
  });

  it("gibt Rückenwind zwei zusätzliche Felder", () => {
    let next = give(game(), "a", "rueckenwind");
    next = useFamilyItem(next, "a", "rueckenwind");
    next = rollBoardTurn(next, "a", () => 0);
    expect(next.players[0].position).toBe("local-weindorf");
    expect(next.players[0].moveBonus).toBe(0);
  });

  it("macht die Weiche einmal kostenlos", () => {
    let next = place(give(game(), "a", "weiche"), "a", "local-stadtpark");
    next = useFamilyItem(next, "a", "weiche");
    next = rollBoardTurn(next, "a", () => 0);
    expect(next.phase).toBe("junction");
    expect(next.pending?.remainingSteps).toBe(1);
    next = chooseBoardJunction(next, "a", "local-scheuerberg");
    expect(next.players[0].coins).toBe(BOARD_START_COINS);
    expect(next.players[0].freeShortcut).toBe(false);
  });

  it("schützt mit Nachtarmband und Schild vor dem Nachtverlust", () => {
    let armband = place(give(game(), "a", "nachtarmband"), "a", "duell-neckar");
    armband = useFamilyItem(armband, "a", "nachtarmband");
    armband = rollBoardTurn(armband, "a", () => 0);
    expect(armband.players[0].coins).toBe(BOARD_START_COINS);
    expect(armband.players[0].nightShield).toBe(false);

    let shield = place(give(game(), "a", "schild"), "a", "duell-neckar");
    shield = useFamilyItem(shield, "a", "schild");
    shield = rollBoardTurn(shield, "a", () => 0);
    expect(shield.players[0].coins).toBe(BOARD_START_COINS);
    expect(shield.players[0].lossShield).toBe(false);
  });

  it("tauscht Positionen nur mit jemandem vor dir und beendet den Zug", () => {
    let next = game();
    next = place(next, "a", "local-marktplatz");
    next = place(next, "b", "local-ballei");
    next = give(next, "a", "tausch");
    next = useFamilyItem(next, "a", "tausch", { targetId: "b" });
    expect(next.players[0].position).toBe("local-ballei");
    expect(next.players[1].position).toBe("local-marktplatz");
    expect(next.turnIndex).toBe(1);
    expect(next.players[0].items).toEqual([]);
  });

  it("stiehlt drei Taler und setzt nicht aus", () => {
    let next = give(game(), "a", "diebeshandschuh");
    next = useFamilyItem(next, "a", "diebeshandschuh", { targetId: "b" });
    expect(next.players[0].coins).toBe(BOARD_START_COINS + 3);
    expect(next.players[1].coins).toBe(BOARD_START_COINS - 3);
    expect(next.turnIndex).toBe(0);
  });

  it("setzt das Minispiel mit Aussetzer aus", () => {
    let next = give(game(), "a", "aussetzer");
    next = useFamilyItem(next, "a", "aussetzer");
    expect(next.players[0].skipMinigame).toBe(true);
    expect(next.players[0].items).toEqual([]);
  });
});
