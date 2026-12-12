import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { BOARD_NODES } from "./board-graph";
import {
  HANDKARTEN,
  HANDKARTEN_MAX_HAND,
  HANDKARTEN_START_HAND,
  handkarte,
  handkartenDeck,
  handkartenSperrgrund,
} from "./handkarten";
import {
  FAMILIE_PARTY_START_COINS,
  playHandCard,
  zieheHandkarte,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };

function newRoom(players = 3) {
  let room = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, selina, T + 1);
  if (players >= 3) room = joinRoom(room, lukas, T + 2);
  return startRoom(room, nico.id, T + 3) as FamiliePartyRoom;
}

/** Sauberer Zug: Karte auf der Hand, kein offener Beat. */
function spielbereit(base: FamiliePartyRoom, cardId: string) {
  const next = structuredClone(base);
  next.phase = "wurf";
  next.phaseAt = 0;
  next.turnEndsAt = 0;
  next.nextAt = null;
  next.turnIndex = 0;
  next.junction = null;
  next.encounter = null;
  next.duel = null;
  next.minigame = null;
  next.zoll = null;
  next.lastField = null;
  next.lastCard = null;
  next.handReveal = null;
  next.handAbgelegt = [];
  next.handDeck = [];
  next.hand[nico.id] = [cardId];
  next.coins[nico.id] = 20;
  next.coins[selina.id] = 10;
  next.coins[lukas.id] = 10;
  next.handSchutz = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.handZollfrei = Object.fromEntries(next.players.map((player) => [player.id, false]));
  next.handSchritte = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.extraRolls = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.positions[nico.id] = BOARD_NODES[5].id;
  next.positions[selina.id] = BOARD_NODES[8].id;
  next.positions[lukas.id] = BOARD_NODES[10].id;
  return next;
}

describe("FamilieParty – Kartenhand aus den 30 Spielkarten", () => {
  it("nutzt genau die 30 Karten, je einmal, ohne Kaufpreis", () => {
    expect(HANDKARTEN).toHaveLength(30);
    expect(new Set(HANDKARTEN.map((karte) => karte.id)).size).toBe(30);
    for (const karte of HANDKARTEN) {
      expect(karte.name.length).toBeGreaterThan(2);
      expect(karte.effect.length).toBeGreaterThan(10);
      expect(karte.ziel).toBe("selbst");
      expect(karte.zeit).toBe("vorwurf");
      expect(karte.kosten).toBe(0);
      expect(karte.maxImSpiel).toBe(1);
    }
    expect(handkartenDeck()).toHaveLength(30);
    expect(new Set(handkartenDeck()).size).toBe(30);
  });

  it("teilt zwei Karten aus und füllt am Rundenende höchstens auf drei auf", () => {
    const room = newRoom();
    for (const player of room.players) {
      expect(room.hand[player.id]).toHaveLength(HANDKARTEN_START_HAND);
    }
    room.hand[nico.id] = room.hand[nico.id].slice(0, 1);
    zieheHandkarte(room, nico.id);
    zieheHandkarte(room, nico.id);
    expect(room.hand[nico.id]).toHaveLength(HANDKARTEN_MAX_HAND);
    zieheHandkarte(room, nico.id);
    expect(room.hand[nico.id]).toHaveLength(HANDKARTEN_MAX_HAND);
  });

  it("gibt Gästen keine Karten, auch nicht beim Nachziehen", () => {
    const room = newRoom();
    room.players[1] = { ...room.players[1], guest: true };
    room.hand[selina.id] = [];
    zieheHandkarte(room, selina.id);
    expect(room.hand[selina.id]).toEqual([]);
  });

  it.each([
    ["rennen-hafenlauf", "schritt"],
    ["schluessel-museum", "taler-geben"],
    ["sonder-duell", "extra-wurf"],
    ["sonder-nacht", "position"],
  ] as const)("verändert den Zug sichtbar: %s", (id, wirkung) => {
    const karte = handkarte(id)!;
    const vorher = spielbereit(newRoom(), id);
    const after = playHandCard(vorher, nico.id, id, {}, T + 30);

    expect(karte.wirkung).toBe(wirkung);
    expect(after).not.toEqual(vorher);
    expect(after.hand[nico.id]).not.toContain(id);
    expect(after.handAbgelegt).toContain(id);
    expect(after.handReveal).toMatchObject({ playerId: nico.id, cardId: id, cardName: karte.name });

    if (wirkung === "schritt") expect(after.handSchritte[nico.id]).toBe(karte.wert);
    if (wirkung === "taler-geben") expect(after.coins[nico.id]).toBe(20 + karte.wert);
    if (wirkung === "extra-wurf") expect(after.extraRolls[nico.id]).toBe(1);
    if (wirkung === "position") {
      expect(after.positions[nico.id]).not.toBe(vorher.positions[nico.id]);
    }
  });

  it("zieht nach dem Ausspielen sofort eine Karte nach", () => {
    const room = spielbereit(newRoom(), "rennen-hafenlauf");
    room.handDeck = ["sonder-duell"];
    const after = playHandCard(room, nico.id, "rennen-hafenlauf", {}, T + 30);
    expect(after.hand[nico.id]).toEqual(["sonder-duell"]);
  });

  it("sperrt jede Karte nach dem Wurf und außerhalb des eigenen Zuges", () => {
    const room = spielbereit(newRoom(), "rennen-hafenlauf");
    const nachWurf = structuredClone(room);
    nachWurf.phase = "feld";
    const vorher = structuredClone(nachWurf);
    expect(() => playHandCard(nachWurf, nico.id, "rennen-hafenlauf", {}, T + 30)).toThrow(
      /vor dem Wurf/,
    );
    expect(nachWurf).toEqual(vorher);

    room.hand[selina.id] = ["rennen-hafenlauf"];
    expect(() =>
      playHandCard(room, selina.id, "rennen-hafenlauf", {}, T + 30),
    ).toThrow(/nicht am Zug/);
  });

  it("prüft fremde Karten und leere Hände ohne Zustandsänderung", () => {
    const room = spielbereit(newRoom(), "rennen-hafenlauf");
    const vorher = structuredClone(room);
    expect(() => playHandCard(room, nico.id, "sonder-duell", {}, T + 30)).toThrow(
      /nicht auf deiner Hand/,
    );
    expect(room).toEqual(vorher);
  });

  it("zeigt eigene IDs nur am eigenen Handy, am TV nur die Anzahl", () => {
    const room = newRoom();
    const tv = publicRoom(room, "tv", T + 10, nico.id).familieparty!;
    const eigen = publicRoom(room, "play", T + 10, nico.id).familieparty!;
    const fremd = publicRoom(room, "play", T + 10, selina.id).familieparty!;

    expect(eigen.hand).toEqual(room.hand[nico.id]);
    expect(fremd.hand).toEqual(room.hand[selina.id]);
    expect(tv.hand).toEqual([]);
    expect(tv.handCounts[nico.id]).toBe(HANDKARTEN_START_HAND);
    for (const karte of HANDKARTEN) {
      expect(JSON.stringify(tv)).not.toContain(karte.id);
    }
  });

  it("nennt an der Handy-Leiste den Grund für eine Sperre", () => {
    const karte = handkarte("rennen-hafenlauf")!;
    const basis = {
      myTurn: true,
      phase: "wurf",
      busy: false,
      blockedReason: null,
      coins: 10,
      anderePersonen: 2,
    };
    expect(handkartenSperrgrund(karte, basis)).toBeNull();
    expect(handkartenSperrgrund(karte, { ...basis, myTurn: false })).toBe(
      "Du bist nicht am Zug.",
    );
    expect(handkartenSperrgrund(karte, { ...basis, busy: true })).toBe(
      "Erst die laufende Aktion beenden.",
    );
    expect(handkartenSperrgrund(karte, { ...basis, phase: "feld" })).toBe(
      "Nur vor dem Wurf.",
    );
  });

  it("startet mit dem vollen Startgeld und deckt keine Karte auf dem TV auf", () => {
    const room = newRoom();
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    expect(room.handReveal).toBeNull();
  });
});
