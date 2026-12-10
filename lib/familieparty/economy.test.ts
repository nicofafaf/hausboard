import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyItemId, FamiliePartyRoom } from "../games/types";
import { FAMILIE_PARTY_ITEMS, familiePartyItemPrice } from "./items";
import {
  FAMILIE_PARTY_BET_WINDOW_MS,
  FAMILIE_PARTY_DUEL_MS,
  FAMILIE_PARTY_MAX_ITEMS,
  FAMILIE_PARTY_SHOP_CHANGE,
  FAMILIE_PARTY_START_COINS,
  advanceFamilieParty,
  betFamiliePartyMinigame,
  buyFamiliePartyItem,
  challengeFamiliePartyDuel,
  chooseFamiliePartyJunction,
  familiePartyOdds,
  inputFamiliePartyMinigame,
  openFamiliePartyMinigame,
  resolveFamiliePartyField,
  rollFamilieParty,
  startFamilieParty,
  startFamiliePartyMinigame,
  tapFamiliePartyDuel,
  totalKeys,
  useFamiliePartyItem,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };
const gast = { id: "g:gast", name: "Gast", guest: true };

function newRoom(players = 2) {
  let room = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, selina, T + 1);
  if (players >= 3) room = joinRoom(room, lukas, T + 2);
  return startRoom(room, nico.id, T + 3) as FamiliePartyRoom;
}

function amShop(room: FamiliePartyRoom, playerId = nico.id) {
  const next = structuredClone(room);
  next.positions[playerId] = "local-weindorf";
  return next;
}

function withItem(room: FamiliePartyRoom, playerId: string, item: FamiliePartyItemId) {
  const next = structuredClone(room);
  next.inventory[playerId] = [...(next.inventory[playerId] ?? []), item];
  return next;
}

describe("FamilieParty – Wirtschaft", () => {
  it("startet mit 10 Talern und hält Schlüssel getrennt", () => {
    const room = newRoom();
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(moved.keys[nico.id].haus).toBe(1);
    expect(moved.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    const bought = buyFamiliePartyItem(amShop(moved), nico.id, "fahrkarte", T + 20);
    expect(bought.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS - 5);
    expect(totalKeys(bought.keys[nico.id])).toBe(1);
  });

  it("hat alle neun Preise und höchstens drei Gegenstände", () => {
    expect(FAMILIE_PARTY_ITEMS.map((item) => [item.id, item.price])).toEqual([
      ["fahrkarte", 5],
      ["taschenlampe", 5],
      ["glueckswuerfel", 8],
      ["funkgeraet", 9],
      ["bootsschluessel", 10],
      ["brezel", 12],
      ["stadtplan", 12],
      ["bukowski", 7],
      ["schleusenmarke", 15],
    ]);
    expect(familiePartyItemPrice("schleusenmarke")).toBe(15);

    let room = amShop(newRoom());
    room.coins[nico.id] = 100;
    room = buyFamiliePartyItem(room, nico.id, "fahrkarte", T + 10);
    room.round += 1;
    room = buyFamiliePartyItem(room, nico.id, "taschenlampe", T + 20);
    room.round += 1;
    room = buyFamiliePartyItem(room, nico.id, "glueckswuerfel", T + 30);
    expect(room.inventory[nico.id]).toHaveLength(FAMILIE_PARTY_MAX_ITEMS);
    room.round += 1;
    expect(() => buyFamiliePartyItem(room, nico.id, "brezel", T + 40)).toThrow(/Gepäck voll/);
  });

  it("lässt nur am eigenen Zug und nur einmal pro Runde kaufen", () => {
    let room = amShop(newRoom());
    expect(() => buyFamiliePartyItem(room, selina.id, "fahrkarte", T + 10)).toThrow(/am Zug/);
    room = buyFamiliePartyItem(room, nico.id, "fahrkarte", T + 10);
    expect(() => buyFamiliePartyItem(room, nico.id, "taschenlampe", T + 11)).toThrow(
      /schon gekauft/,
    );
    room.round += 1;
    expect(() => buyFamiliePartyItem(room, nico.id, "fahrkarte", T + 12)).toThrow(/schon im Gepäck/);
  });

  it("setzt die Fahrkarte als Bewegung ohne Wurf ein", () => {
    let room = withItem(newRoom(), nico.id, "fahrkarte");
    const before = room.coins[nico.id];
    room = useFamiliePartyItem(room, nico.id, "fahrkarte", T + 10);
    expect(room.positions[nico.id]).toBe("local-weindorf");
    expect(room.phase).toBe("feld");
    expect(room.inventory[nico.id]).toEqual([]);
    // Das Ziel ist das Shopfeld: Es zahlt jetzt genau ein Taler Wechselgeld.
    expect(room.lastField?.coinDelta).toBe(FAMILIE_PARTY_SHOP_CHANGE);
    expect(room.coins[nico.id]).toBe(before + FAMILIE_PARTY_SHOP_CHANGE);
  });

  it("lässt den Glückswürfel 1 bis 10 wählen", () => {
    let room = withItem(newRoom(), nico.id, "glueckswuerfel");
    room = useFamiliePartyItem(room, nico.id, "glueckswuerfel", T + 10, { value: 10 });
    expect(room.phase).toBe("gabelung");
    room = chooseFamiliePartyJunction(room, nico.id, "local-ballei", room.turnEndsAt + 1);
    expect(room.positions[nico.id]).toBe("local-scala");
    expect(room.lastRoll?.die).toBe(10);
    expect(room.inventory[nico.id]).toEqual([]);
  });

  it("gibt der Taschenlampe am Nachtfeld Nachtsicht und Taler", () => {
    let room = withItem(newRoom(), nico.id, "taschenlampe");
    room.phase = "feld";
    room.positions[nico.id] = 15;
    room = useFamiliePartyItem(room, nico.id, "taschenlampe", T + 10);
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS + 3);
    expect(room.inventory[nico.id]).toEqual([]);
    expect(room.lastItemUse?.text).toContain("Abkürzung");
    expect(room.lastItemUse?.text).toContain("Wartberg");
  });

  it("lässt das Bukowski-Armband am Nachtfeld mindestens 3 würfeln", () => {
    let room = withItem(newRoom(), nico.id, "bukowski");
    room.positions[nico.id] = "local-bukowski";
    room = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(room.lastRoll?.die).toBe(3);
    expect(room.phase).toBe("gabelung");
    room = chooseFamiliePartyJunction(room, nico.id, "schluesselfund-rostig", room.turnEndsAt + 1);
    expect(room.positions[nico.id]).toBe("local-schleuse-horkheim");
    expect(room.inventory[nico.id]).toContain("bukowski");
  });

  it("hält die Schleusen-Marke bei höchstens einem Exemplar", () => {
    let room = amShop(newRoom());
    room.coins[nico.id] = 100;
    room = buyFamiliePartyItem(room, nico.id, "schleusenmarke", T + 10);
    room.round += 1;
    expect(() => buyFamiliePartyItem(room, nico.id, "schleusenmarke", T + 20)).toThrow(/schon im Gepäck/);
  });

  it("verschickt mit dem Funkgerät genau eine Nachricht", () => {
    let room = withItem(newRoom(), nico.id, "funkgeraet");
    room = useFamiliePartyItem(room, nico.id, "funkgeraet", T + 10, {
      targetId: selina.id,
      text: "Treffen wir uns am Hafen?",
    });
    expect(room.messages).toHaveLength(1);
    expect(room.messages[0]).toMatchObject({
      fromId: nico.id,
      toId: selina.id,
      text: "Treffen wir uns am Hafen?",
    });
    expect(room.inventory[nico.id]).toEqual([]);
  });

  it("springt mit dem Bootsschlüssel über den Neckarsteg", () => {
    let room = withItem(newRoom(), nico.id, "bootsschluessel");
    room.positions[nico.id] = 2;
    room = useFamiliePartyItem(room, nico.id, "bootsschluessel", T + 10);
    expect(room.positions[nico.id]).toBe("local-laube");
    expect(room.lastMove?.shortcut).toContain("Bootsschlüssel");
    expect(room.inventory[nico.id]).toEqual([]);
  });

  it("gibt der Brezel genau einen zusätzlichen Wurf", () => {
    let room = withItem(newRoom(), nico.id, "brezel");
    room = useFamiliePartyItem(room, nico.id, "brezel", T + 10);
    expect(room.extraRolls[nico.id]).toBe(1);
    room = rollFamilieParty(room, nico.id, T + 20, () => 0);
    room = resolveFamiliePartyField(room, nico.id, room.turnEndsAt + 1);
    expect(room.phase).toBe("wurf");
    expect(room.turnIndex).toBe(0);
    expect(room.extraRolls[nico.id]).toBe(0);
  });

  it("lässt den Stadtplan die Abzweigung wählen", () => {
    let room = withItem(newRoom(), nico.id, "stadtplan");
    room.positions[nico.id] = 3;
    room = useFamiliePartyItem(room, nico.id, "stadtplan", T + 10, { route: "main" });
    expect(room.routeChoices[nico.id]).toBe("main");
    room = rollFamilieParty(room, nico.id, T + 20, () => 0);
    expect(room.positions[nico.id]).toBe("local-stadtpark");
    expect(room.lastMove?.shortcut).toBeNull();
  });

  it("weicht mit dem Bukowski-Armband einer Begegnung aus", () => {
    let room = withItem(newRoom(), nico.id, "bukowski");
    room.positions[nico.id] = "local-ballei";
    // Kein zahlungsfähiger Gegner: Die Begegnung bleibt der Ersatzweg.
    room.coins[selina.id] = 0;
    room = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(room.positions[nico.id]).toBe("duell-neckar");
    expect(room.duel).toBeNull();
    expect(room.encounter?.playerId).toBe(nico.id);
    room = useFamiliePartyItem(room, nico.id, "bukowski", T + 20);
    expect(room.encounter).toBeNull();
    room = resolveFamiliePartyField(room, nico.id, room.turnEndsAt + 1);
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("zahlt ohne Armband die Begegnung und gewährt die Schleusen-Marke", () => {
    let room = newRoom();
    room.positions[nico.id] = "local-ballei";
    room.coins[selina.id] = 0;
    room = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(room.encounter?.playerId).toBe(nico.id);
    room = resolveFamiliePartyField(room, nico.id, room.turnEndsAt + 1);
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS - 2);

    let sluice = withItem(newRoom(), nico.id, "schleusenmarke");
    sluice.phase = "feld";
    sluice.positions[nico.id] = 19;
    sluice = useFamiliePartyItem(sluice, nico.id, "schleusenmarke", T + 10);
    expect(sluice.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS + 5);
    expect(sluice.inventory[nico.id]).toEqual([]);
  });
});

describe("FamilieParty – Duelle", () => {
  it("entscheidet per Serverzeit und zahlt dem Sieger", () => {
    let room = newRoom();
    room = challengeFamiliePartyDuel(room, nico.id, selina.id, 4, T + 10);
    room = tapFamiliePartyDuel(room, selina.id, T + 20);
    room = tapFamiliePartyDuel(room, nico.id, T + 60);
    expect(room.lastDuel?.winnerId).toBe(selina.id);
    expect(room.coins[nico.id]).toBe(6);
    expect(room.coins[selina.id]).toBe(14);
    expect(totalKeys(room.keys[nico.id])).toBe(0);
  });

  it("lässt bei Gleichstand niemanden zahlen", () => {
    let room = newRoom();
    room = challengeFamiliePartyDuel(room, nico.id, selina.id, 5, T + 10);
    room = tapFamiliePartyDuel(room, nico.id, T + 20);
    room = tapFamiliePartyDuel(room, selina.id, T + 20);
    expect(room.lastDuel?.outcome).toBe("draw");
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    expect(room.coins[selina.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("wertet einen einzelnen Tipp nach Ablauf der Zeit", () => {
    let room = newRoom();
    room = challengeFamiliePartyDuel(room, nico.id, selina.id, 3, T + 10);
    room = tapFamiliePartyDuel(room, nico.id, T + 20);
    room = advanceFamilieParty(room, T + 10 + FAMILIE_PARTY_DUEL_MS + 1);
    expect(room.lastDuel?.winnerId).toBe(nico.id);
    expect(room.coins[nico.id]).toBe(13);
    expect(room.coins[selina.id]).toBe(7);
  });

  it("prüft Einsatz und Feldnähe", () => {
    const room = newRoom();
    expect(() => challengeFamiliePartyDuel(room, nico.id, selina.id, 0, T + 10)).toThrow(/1 und 10/);
    expect(() => challengeFamiliePartyDuel(room, nico.id, selina.id, 11, T + 10)).toThrow(/1 und 10/);
    const apart = structuredClone(room);
    apart.positions[selina.id] = 5;
    expect(() => challengeFamiliePartyDuel(apart, nico.id, selina.id, 2, T + 10)).toThrow(/Feld/);
  });
});

describe("FamilieParty – Wetten", () => {
  it("berechnet die Quoten aus der laufenden Rangfolge", () => {
    const room = newRoom(3);
    room.keys[nico.id] = { haus: 2, golden: 0, rostig: 0 };
    expect(familiePartyOdds(room, selina.id, nico.id)).toBe(1.5);
    expect(familiePartyOdds(room, nico.id, nico.id)).toBe(2.0);
    expect(familiePartyOdds(room, selina.id, selina.id)).toBe(2.0);
    expect(familiePartyOdds(room, nico.id, lukas.id)).toBe(2.5);
    expect(familiePartyOdds(room, nico.id, selina.id)).toBe(3.0);
  });

  it("öffnet das Wettfenster fünf Sekunden und zahlt die Quote", () => {
    let room = newRoom(3);
    room.coins[nico.id] = 20;
    room = startFamiliePartyMinigame(room, "audi", T + 10, () => 0.5, "feld", "blitzreaktion");
    const winner = room.minigame!.ranking[0];
    room = betFamiliePartyMinigame(room, nico.id, winner, 4, T + 1_000);
    expect(room.coins[nico.id]).toBe(16);
    expect(() => betFamiliePartyMinigame(room, selina.id, winner, 2, T + 10 + FAMILIE_PARTY_BET_WINDOW_MS)).toThrow(
      /Wettfenster/,
    );
    room = advanceFamilieParty(room, T + 10 + FAMILIE_PARTY_BET_WINDOW_MS);
    expect(room.minigame?.status).toBe("lauf");
    room = inputFamiliePartyMinigame(
      room,
      nico.id,
      { kind: "tap" },
      room.minigame!.countdownEndsAt + 6_000,
    );
    room = advanceFamilieParty(room, room.minigame!.endsAt);
    expect(room.minigame?.status).toBe("ergebnis");
    const bet = room.minigame!.bets.find((entry) => entry.playerId === nico.id)!;
    expect(bet.payout).toBeGreaterThan(0);
    expect(room.coins[nico.id]).toBe(16 + (bet.payout ?? 0) + (room.minigame!.awards[nico.id] ?? 0));
    expect(totalKeys(room.keys[nico.id])).toBe(0);
  });

  it("gibt unter fünf Talern einen Trost-Taler", () => {
    let room = newRoom(4);
    room.coins[selina.id] = 2;
    room = startFamiliePartyMinigame(room, "audi", T + 10, () => 0.99);
    room.minigame!.awards[selina.id] = 0;
    room = advanceFamilieParty(room, T + 10 + FAMILIE_PARTY_BET_WINDOW_MS);
    room = advanceFamilieParty(room, room.minigame!.endsAt);
    expect(room.minigame!.consolationIds).toContain(selina.id);
    // Auch ohne Eingabe gibt es 2 Punkte; danach hebt der Trost-Taler auf 5.
    expect(room.coins[selina.id]).toBe(5);
  });

  it("startet nur am Ereignisfeld und nicht aus der Lobby", () => {
    const room = newRoom(3);
    room.positions[nico.id] = "ereignis-neckar";
    const opened = openFamiliePartyMinigame(room, nico.id, T + 10, () => 0.4);
    expect(opened.minigame?.fieldId).toBe("ereignis-neckar");
    const lobby = createRoom("familieparty", nico, "8081", T, { maxPlayers: 4 });
    expect(() => openFamiliePartyMinigame(lobby as FamiliePartyRoom, nico.id, T + 1)).toThrow();
  });
});

describe("FamilieParty – Reconnect und Sicht", () => {
  it("behält Taler, Gepäck, Position und laufendes Duell", () => {
    let room = newRoom();
    room.positions[nico.id] = 8;
    room.coins[nico.id] = 21;
    room.inventory[nico.id] = ["fahrkarte", "brezel"];
    room.positions[selina.id] = 8;
    room = challengeFamiliePartyDuel(room, nico.id, selina.id, 3, T + 10);
    const reconnected = joinRoom(room, nico, T + 20) as FamiliePartyRoom;
    expect(reconnected.coins[nico.id]).toBe(21);
    expect(reconnected.inventory[nico.id]).toEqual(["fahrkarte", "brezel"]);
    expect(reconnected.positions[nico.id]).toBe(8);
    expect(reconnected.duel?.stake).toBe(3);
    expect(reconnected.coins[selina.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("zeigt am Handy nur die eigene Person und keine fremden Töpfe", () => {
    const room = newRoom(3);
    room.coins[selina.id] = 99;
    room.keys[selina.id] = { haus: 9, golden: 0, rostig: 0 };
    room.inventory[selina.id] = ["schleusenmarke"];
    const play = publicRoom(room, "play", T, nico.id);
    const fp = play.familieparty!;
    expect(fp.board).toBeNull();
    expect(fp.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    expect(fp.coins[selina.id]).toBeUndefined();
    expect(fp.keys[selina.id]).toBeUndefined();
    expect(fp.positions[selina.id]).toBeUndefined();
    expect(fp.inventory[selina.id]).toBeUndefined();
    expect(play.ranking).toHaveLength(1);
    expect(play.ranking[0].playerId).toBe(nico.id);
  });

  it("lässt Gäste nicht eröffnen und nicht als Gastgeber starten", () => {
    expect(() => createRoom("familieparty", gast, "8082", T)).toThrow(/Gäste/);
    const room = createRoom("familieparty", nico, "8083", T, { maxPlayers: 4 });
    expect(() => startFamilieParty(room as FamiliePartyRoom, gast.id, T + 1)).toThrow();
  });
});
