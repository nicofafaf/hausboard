import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { BOARD_NODES } from "./board-graph";
import {
  ereignisKarte,
  ereignisKarteGewichtet,
  ereignisStaerke,
} from "./ereignis-karten";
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
  applyFamiliePartyField,
  playHandCard,
  resolveFamiliePartyField,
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

/** Sauberer Zug: Karte auf der Hand, genug Taler, kein offener Beat. */
function spielbereit(base: FamiliePartyRoom, cardId: string, phase: "wurf" | "feld") {
  const next = structuredClone(base);
  next.phase = phase;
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
  next.lastMove =
    phase === "feld"
      ? { playerId: nico.id, from: 0, to: 1, steps: 1, path: [0, 1], shortcut: null }
      : null;
  return next;
}

function erwarteterGewinn(cardId: string): number {
  if (cardId === "diebstahl" || cardId === "maut" || cardId === "notgroschen") return 2;
  return 0;
}

describe("FamilieParty – Kartenhand", () => {
  it("legt 12 Karten mit Ziel, Zeitpunkt, Kosten und Höchstzahl an", () => {
    expect(HANDKARTEN).toHaveLength(12);
    for (const karte of HANDKARTEN) {
      expect(karte.name.length).toBeGreaterThan(2);
      expect(karte.effect.length).toBeGreaterThan(15);
      expect(["selbst", "person", "alle"]).toContain(karte.ziel);
      expect(["vorwurf", "nachwurf"]).toContain(karte.zeit);
      expect(karte.kosten).toBeGreaterThanOrEqual(0);
      expect(karte.maxImSpiel).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(karte.wert)).toBe(true);
    }
    expect(HANDKARTEN.filter((karte) => karte.ziel === "alle")).toHaveLength(1);
    expect(HANDKARTEN.filter((karte) => karte.zeit === "nachwurf")).toHaveLength(3);
    for (const id of ["selbst", "person", "alle"]) {
      expect(HANDKARTEN.some((karte) => karte.ziel === id)).toBe(true);
    }
  });

  it("teilt zwei Karten aus und hält die Höchstzahl im Stapel ein", () => {
    const room = newRoom();
    for (const player of room.players) {
      expect(room.hand[player.id]).toHaveLength(HANDKARTEN_START_HAND);
      for (const id of room.hand[player.id]) {
        expect(HANDKARTEN.some((karte) => karte.id === id)).toBe(true);
      }
    }
    const gezaehlt = new Map<string, number>();
    for (const hand of Object.values(room.hand)) {
      for (const id of hand) gezaehlt.set(id, (gezaehlt.get(id) ?? 0) + 1);
    }
    for (const karte of HANDKARTEN) {
      expect(gezaehlt.get(karte.id) ?? 0).toBeLessThanOrEqual(karte.maxImSpiel);
    }
    expect(handkartenDeck()).toHaveLength(
      HANDKARTEN.reduce((summe, karte) => summe + karte.maxImSpiel, 0),
    );
  });

  it.each(
    HANDKARTEN.map((karte) => ({
      karte,
      phase: karte.zeit === "vorwurf" ? ("wurf" as const) : ("feld" as const),
      targetId: karte.ziel === "person" ? selina.id : null,
    })),
  )("wirkt gültig gespielt: $karte.name", ({ karte, phase, targetId }) => {
    const room = spielbereit(newRoom(), karte.id, phase);
    const vorher = structuredClone(room);
    const after = playHandCard(room, nico.id, karte.id, { targetId }, T + 30);

    expect(after).not.toEqual(vorher);
    expect(after.hand[nico.id]).not.toContain(karte.id);
    expect(after.handAbgelegt).toContain(karte.id);
    expect(after.handReveal).toMatchObject({
      playerId: nico.id,
      cardId: karte.id,
      cardName: karte.name,
    });
    expect(after.coins[nico.id]).toBe(
      20 - karte.kosten + erwarteterGewinn(karte.id),
    );

    if (karte.wirkung === "schritt") {
      expect(after.handSchritte[nico.id]).toBe(karte.wert);
    }
    if (karte.wirkung === "schutz") {
      expect(after.handSchutz[nico.id]).toBe(1);
    }
    if (karte.wirkung === "zoll") {
      expect(after.handZollfrei[nico.id]).toBe(true);
    }
    if (karte.wirkung === "extra-wurf") {
      expect(after.extraRolls[nico.id]).toBe(1);
    }
    if (karte.wirkung === "position") {
      expect(after.positions).not.toEqual(vorher.positions);
    }
    if (karte.wirkung === "taler-nehmen" && karte.ziel === "person") {
      expect(after.coins[selina.id]).toBe(8);
    }
    if (karte.wirkung === "taler-nehmen" && karte.ziel === "alle") {
      expect(after.coins[selina.id]).toBe(9);
      expect(after.coins[lukas.id]).toBe(9);
    }
    if (karte.wirkung === "taler-geben") {
      expect(after.coins[nico.id]).toBe(21);
    }
  });

  it.each(
    HANDKARTEN.map((karte) => ({
      karte,
      phase: karte.zeit === "vorwurf" ? ("wurf" as const) : ("feld" as const),
      targetId: karte.ziel === "person" ? selina.id : null,
    })),
  )("lehnt ungültig ab und ändert nichts: $karte.name", ({ karte, phase }) => {
    const basis = spielbereit(newRoom(), karte.id, phase);
    const ziel = karte.ziel === "person" ? selina.id : null;
    const falsch = (mut: (room: FamiliePartyRoom) => void) => {
      const room = structuredClone(basis);
      mut(room);
      const vorher = structuredClone(room);
      expect(() =>
        playHandCard(room, nico.id, karte.id, { targetId: ziel }, T + 30),
      ).toThrow();
      expect(room).toEqual(vorher);
    };

    falsch((room) => {
      room.phase = phase === "wurf" ? "feld" : "wurf";
      if (room.phase === "feld") {
        room.lastMove = {
          playerId: nico.id,
          from: 0,
          to: 1,
          steps: 1,
          path: [0, 1],
          shortcut: null,
        };
      }
    });
    falsch((room) => {
      room.hand[nico.id] = [];
    });
    falsch((room) => {
      room.coins[nico.id] = 0;
    });
    if (karte.ziel === "person") {
      const ohneZiel = structuredClone(basis);
      ohneZiel.players = ohneZiel.players.filter((player) => player.id !== selina.id);
      const ohneZielVorher = structuredClone(ohneZiel);
      expect(() =>
        playHandCard(ohneZiel, nico.id, karte.id, { targetId: selina.id }, T + 30),
      ).toThrow();
      expect(ohneZiel).toEqual(ohneZielVorher);

      const falschesZiel = structuredClone(basis);
      const vorher = structuredClone(falschesZiel);
      expect(() =>
        playHandCard(falschesZiel, nico.id, karte.id, { targetId: nico.id }, T + 30),
      ).toThrow();
      expect(falschesZiel).toEqual(vorher);
    } else {
      const falschesZiel = structuredClone(basis);
      const vorher = structuredClone(falschesZiel);
      expect(() =>
        playHandCard(falschesZiel, nico.id, karte.id, { targetId: selina.id }, T + 30),
      ).toThrow();
      expect(falschesZiel).toEqual(vorher);
    }
  });

  it("prüft die Karte serverseitig: fremde Person, falscher Zug, offener Zoll", () => {
    const room = spielbereit(newRoom(), "notgroschen", "feld");
    const vorher = structuredClone(room);
    expect(() => playHandCard(room, selina.id, "notgroschen", {}, T + 30)).toThrow();
    expect(room).toEqual(vorher);

    const offen = structuredClone(room);
    offen.zoll = {
      playerId: nico.id,
      name: nico.name,
      offen: null,
      text: "",
      at: T,
    };
    const zollVorher = structuredClone(offen);
    expect(() => playHandCard(offen, nico.id, "notgroschen", {}, T + 30)).toThrow();
    expect(offen).toEqual(zollVorher);
  });

  it("nennt an der Handy-Leiste für jede Sperre einen Grund", () => {
    const karte = handkarte("diebstahl")!;
    const basis = {
      myTurn: true,
      phase: "wurf",
      busy: false,
      blockedReason: null,
      coins: 10,
      anderePersonen: 2,
    };
    expect(handkartenSperrgrund(karte, basis)).toBeNull();
    expect(handkartenSperrgrund(karte, { ...basis, myTurn: false })).toBe("Du bist nicht am Zug.");
    expect(handkartenSperrgrund(karte, { ...basis, busy: true })).toBe(
      "Erst die laufende Aktion beenden.",
    );
    expect(handkartenSperrgrund(karte, { ...basis, phase: "feld" })).toBe("Nur vor dem Wurf.");
    expect(handkartenSperrgrund(handkarte("notgroschen")!, basis)).toBe("Nur nach dem Wurf.");
    expect(handkartenSperrgrund(karte, { ...basis, coins: 0 })).toBe("Dir fehlen 1 Taler.");
    expect(handkartenSperrgrund(karte, { ...basis, anderePersonen: 0 })).toBe(
      "Keine andere Person im Spiel.",
    );
    expect(
      handkartenSperrgrund(karte, { ...basis, blockedReason: "Erst den Zoll entscheiden." }),
    ).toBe("Erst den Zoll entscheiden.");
  });

  it("sperrt Gabelung, Finale und Ergebnis für jede Karte", () => {
    for (const phase of ["gabelung", "finale", "ergebnis"] as const) {
      const room = spielbereit(newRoom(), "notgroschen", "feld");
      room.phase = phase;
      const vorher = structuredClone(room);
      expect(() => playHandCard(room, nico.id, "notgroschen", {}, T + 30)).toThrow();
      expect(room).toEqual(vorher);
    }
  });

  it("deckelt Talerkarten: kein Diebstahl unter null, Maut höchstens 1 je Person", () => {
    const arm = spielbereit(newRoom(), "diebstahl", "wurf");
    arm.coins[selina.id] = 1;
    const geklaut = playHandCard(arm, nico.id, "diebstahl", { targetId: selina.id }, T + 30);
    expect(geklaut.coins[selina.id]).toBe(0);
    expect(geklaut.coins[nico.id]).toBe(20);

    const leer = spielbereit(newRoom(), "diebstahl", "wurf");
    leer.coins[selina.id] = 0;
    const nichts = playHandCard(leer, nico.id, "diebstahl", { targetId: selina.id }, T + 30);
    expect(nichts.coins[selina.id]).toBe(0);
    expect(nichts.coins[nico.id]).toBe(19);

    const maut = spielbereit(newRoom(), "maut", "wurf");
    maut.coins[selina.id] = 0;
    const gezahlt = playHandCard(maut, nico.id, "maut", {}, T + 30);
    expect(gezahlt.coins[nico.id]).toBe(19);
  });

  it("zieht am Rundenende eine Karte nach, höchstens bis drei", () => {
    let room = newRoom(2);
    room = structuredClone(room);
    room.turnIndex = 1;
    room.phase = "feld";
    room.phaseAt = 0;
    room.turnEndsAt = 0;
    room.minigameRound = room.round;
    room.positions[selina.id] = BOARD_NODES[3].id;
    room.lastMove = {
      playerId: selina.id,
      from: 2,
      to: 3,
      steps: 1,
      path: [2, 3],
      shortcut: null,
    };
    room.hand[nico.id] = room.hand[nico.id].slice(0, 2);
    room.hand[selina.id] = room.hand[selina.id].slice(0, 2);

    const after = resolveFamiliePartyField(room, selina.id, T + 30);
    expect(after.round).toBe(room.round + 1);
    expect(after.hand[nico.id]).toHaveLength(3);
    expect(after.hand[selina.id]).toHaveLength(3);
  });

  it("zeigt eigene IDs nur am eigenen Handy, am TV nur die Anzahl", () => {
    const room = newRoom();
    const tv = publicRoom(room, "tv", T + 10, nico.id).familieparty!;
    const eigen = publicRoom(room, "play", T + 10, nico.id).familieparty!;
    const fremd = publicRoom(room, "play", T + 10, selina.id).familieparty!;

    expect(eigen.hand).toEqual(room.hand[nico.id]);
    expect(fremd.hand).toEqual(room.hand[selina.id]);
    expect(fremd.hand).not.toEqual(room.hand[nico.id]);
    expect(tv.hand).toEqual([]);
    expect(tv.handCounts[nico.id]).toBe(HANDKARTEN_START_HAND);
    expect(tv.handCounts[selina.id]).toBe(HANDKARTEN_START_HAND);
    for (const karte of HANDKARTEN) {
      expect(JSON.stringify(tv)).not.toContain(karte.id);
    }

    const nachZug = playHandCard(
      spielbereit(room, "rueckenwind", "wurf"),
      nico.id,
      "rueckenwind",
      {},
      T + 30,
    );
    const tvNachher = publicRoom(nachZug, "tv", T + 31, nico.id).familieparty!;
    expect(tvNachher.handReveal?.cardId).toBe("rueckenwind");
    expect(tvNachher.hand).toEqual([]);
  });

  it("gewichtet Ereigniskarten nach Rang: hinten zieht stärker", () => {
    expect(ereignisStaerke(ereignisKarteGewichtet(0, false))).toBe(
      ereignisStaerke(ereignisKarte(0)),
    );
    expect(ereignisStaerke(ereignisKarteGewichtet(0, true))).toBeGreaterThan(
      ereignisStaerke(ereignisKarte(0)),
    );
  });

  it("gibt dem letzten Platz am Ereignisfeld die stärkere Karte", () => {
    const eventFeld = BOARD_NODES.find((node) => node.effect.kind === "ereignis");
    expect(eventFeld).toBeDefined();
    const room = newRoom(2);
    room.phase = "feld";
    room.positions[nico.id] = eventFeld!.id;
    room.positions[selina.id] = eventFeld!.id;
    room.coins[nico.id] = 0;
    room.coins[selina.id] = FAMILIE_PARTY_START_COINS;
    room.eventDeckIndex = 0;
    room.phaseAt = 0;
    room.turnEndsAt = 0;

    const result = applyFamiliePartyField(room, nico.id, T + 30);
    expect(result.card).not.toBeNull();
    expect(ereignisStaerke(result.card!)).toBeGreaterThan(ereignisStaerke(ereignisKarte(0)));
    expect(room.eventDeckIndex).toBe(1);
  });
});
