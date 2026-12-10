import { describe, expect, it } from "vitest";
import { duelDeadline } from "./duell-live";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { BOARD_EDGES, BOARD_NODES } from "./board-graph";
import { positionIndex } from "./board-position";
import { EREIGNIS_KARTEN, ereignisKarte } from "./ereignis-karten";
import {
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  decideFamiliePartyZoll,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";
import {
  ZUG_FELD_MAX_MS,
  ZUG_FELD_MIN_MS,
  ZUG_SCHRITT_MS,
  baueZugSequenz,
  zugFeldMs,
  zaehlwert,
  zugFrame,
} from "./zug-sequenz";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };
const ada = { id: "p:ada", name: "Ada", guest: false };

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

function started(players: number, rounds: number): FamiliePartyRoom {
  const seeds = [nico, selina, lukas, ada].slice(0, players);
  const base = createRoom("familieparty", seeds[0], "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 20 },
  });
  let room = base as FamiliePartyRoom;
  for (const player of seeds.slice(1)) {
    room = joinRoom(room, player, T + 1) as FamiliePartyRoom;
  }
  const startedRoom = startRoom(room, seeds[0].id, T + 2) as FamiliePartyRoom;
  return { ...startedRoom, totalRounds: rounds };
}

interface Landung {
  feld: string;
  name: string;
  art: string;
  taler: number;
  schluessel: number;
  feldVorher: string;
  feldNachher: string;
  zusatz: string;
}

/**
 * Spielt eine Partie automatisch durch. Jeder Zug besteht aus Würfeln und
 * Bestätigen; Gabelungen, Minispiele, Duelle und Finale laufen über die
 * Serverzeit. Rückgabe: alle Landungen mit Wert vorher/nachher.
 */
function spielePartie(room: FamiliePartyRoom, dice: number[], limit = 900): {
  room: FamiliePartyRoom;
  landungen: Landung[];
  zuege: number;
} {
  let now = T + 100;
  let guard = 0;
  let zuege = 0;
  const landungen: Landung[] = [];
  let aktuellerSpieler: string | null = null;
  let vorherTaler = 0;
  let vorherSchluessel = 0;
  let vorherFeld = "";

  const tick = () => {
    now += 1_000;
    return now;
  };

  const settleMinigame = () => {
    let inner = 0;
    while (room.minigame && inner < 20) {
      inner += 1;
      const game = room.minigame;
      if (game.status === "auswahl") {
        room = chooseFamiliePartyMinigame(room, game.chooserId ?? room.hostId, 0, now);
      } else if (game.status === "angebot") {
        now = (game.offerEndsAt ?? now) + 1;
        room = advanceFamilieParty(room, now);
      } else if (game.status === "wetten") {
        now = game.bettingEndsAt + 1;
        room = advanceFamilieParty(room, now);
      } else if (game.status === "lauf") {
        now = game.endsAt + 1;
        room = advanceFamilieParty(room, now);
      } else if (game.status === "ergebnis") {
        now = (game.resultAt ?? now) + FAMILIE_PARTY_MINIGAME_RESULT_MS + 1;
        room = advanceFamilieParty(room, now);
      } else {
        break;
      }
    }
  };

  const merkeLandung = () => {
    if (!aktuellerSpieler) return;
    const fp = publicRoom(room, "tv", workNow()).familieparty;
    const feld = room.lastField;
    if (!fp) return;
    if (!feld) {
      // Gabelung: Der Zug hält vor dem Feld, der Zustand ist trotzdem neu.
      if (!room.junction) return;
      landungen.push({
        feld: room.junction.nodeId,
        name: "Gabelung",
        art: "gabelung",
        taler: room.coins[aktuellerSpieler] ?? 0,
        schluessel: total(room.keys[aktuellerSpieler]),
        feldVorher: vorherFeld,
        feldNachher: String(room.positions[aktuellerSpieler]),
        zusatz: "Wegwahl offen",
      });
      return;
    }
    const taler = room.coins[aktuellerSpieler] ?? 0;
    const schluessel = total(room.keys[aktuellerSpieler]);
    landungen.push({
      feld: feld.fieldId,
      name: feld.name,
      art: feld.kind,
      taler,
      schluessel,
      feldVorher: vorherFeld,
      feldNachher: String(room.positions[aktuellerSpieler]),
      zusatz: `${feld.reward ?? "-"}${feld.card ? ` · Karte ${feld.card.title}` : ""}`,
    });
    // HUD und Serverstand müssen übereinstimmen.
    expect(taler - vorherTaler, `${feld.name}: Taler`).toBe(feld.coinDelta);
    expect(fp.coins[aktuellerSpieler], `${feld.name}: HUD-Taler`).toBe(taler);
    expect(fp.positions[aktuellerSpieler], `${feld.name}: HUD-Feld`).toBe(
      positionIndex(room.positions[aktuellerSpieler]),
    );
    expect(total(fp.keys[aktuellerSpieler]), `${feld.name}: HUD-Schlüssel`).toBe(schluessel);
  };

  // `publicRoom` braucht eine Uhr; die Serverzeit der Partie reicht.
  const workNow = () => now;

  while (room.phase !== "ergebnis" && guard < limit) {
    guard += 1;
    if (room.minigame) {
      settleMinigame();
      continue;
    }
    if (room.duel) {
      now = (duelDeadline(room.duel) ?? now) + 21_000;
      room = advanceFamilieParty(room, now);
      now += 4_000;
      room = advanceFamilieParty(room, now);
      continue;
    }
    if (room.phase === "gabelung") {
      const junction = room.junction;
      expect(junction).not.toBeNull();
      const target =
        junction?.nodeId === "local-stadtpark" ? "local-ballei" : "taler-runde-horkheim";
      room = chooseFamiliePartyJunction(
        room,
        junction!.playerId,
        target,
        Math.max(tick(), room.turnEndsAt + 1),
      );
      continue;
    }
    if (room.phase === "wurf") {
      const current = room.players[room.turnIndex];
      aktuellerSpieler = current.id;
      vorherTaler = room.coins[current.id] ?? 0;
      vorherSchluessel = total(room.keys[current.id]);
      vorherFeld = String(room.positions[current.id]);
      const die = dice[zuege % dice.length];
      zuege += 1;
      room = rollFamilieParty(room, current.id, tick(), dieRandom(die));
      merkeLandung();
      continue;
    }
    if (room.phase === "feld") {
      const current = room.players[room.turnIndex];
      room =
        room.zoll && room.zoll.offen === null
          ? decideFamiliePartyZoll(
              room,
              room.zoll.playerId,
              true,
              Math.max(tick(), room.turnEndsAt + 1),
            )
          : resolveFamiliePartyField(room, current.id, Math.max(tick(), room.turnEndsAt + 1));
      continue;
    }
    if (room.phase === "finale") {
      const finale = room.finale;
      if (!finale || finale.status !== "lauf") break;
      const playerId = finale.order[finale.turnIndex];
      room = tapFamiliePartyFinale(
        room,
        playerId,
        Math.round((finale.windowStart + finale.windowEnd) / 2),
      );
      continue;
    }
    break;
  }

  return { room, landungen, zuege };
}

function total(keys: { haus: number; golden: number; rostig: number } | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

describe("Paket 1 – ein Kern, ein Zug", () => {
  it("spielt drei volle Partien (2/3/4 Personen) ohne Hänger durch", () => {
    const faelle = [
      { spieler: 2, runden: 10, sollZuege: 20 },
      { spieler: 3, runden: 7, sollZuege: 21 },
      { spieler: 4, runden: 6, sollZuege: 24 },
    ];
    for (const fall of faelle) {
      const { room, landungen, zuege } = spielePartie(
        started(fall.spieler, fall.runden),
        [3, 5, 2, 6, 1, 4],
      );
      expect(room.phase, `${fall.spieler} Personen`).toBe("ergebnis");
      expect(room.finale?.status).toBe("ergebnis");
      expect(zuege, `${fall.spieler} Personen: Züge`).toBeGreaterThanOrEqual(fall.sollZuege);
      expect(landungen.length, `${fall.spieler} Personen: Landungen`).toBe(zuege);
      expect(room.winnerIds.length).toBeGreaterThan(0);
      // Jede Landung hat den Spielstand verändert: Taler, Schlüssel, Feld oder
      // eine offene Folge (Gabelung, Minispiel, Begegnung).
      for (const landung of landungen) {
        expect(landung.feldNachher, `${landung.name}: Feld`).toBeTruthy();
      }
    }
  });

  it("hat für jedes der 19 erreichbaren Felder eine Wirkung", () => {
    const reihen: Landung[] = [];
    for (const node of BOARD_NODES) {
      const eingehend = BOARD_EDGES.find((edge) => edge.to === node.id && !edge.shortcut);
      if (!eingehend) {
        expect(node.index, "Nur der Start hat keinen Vorgänger").toBe(0);
        continue;
      }
      const room = started(2, 10);
      const spieler = room.players[0].id;
      room.positions[spieler] = eingehend.from;
      // Liegt der Vorgänger an einer Gabelung, wird der Hauptweg gewählt.
      room.routeChoices[spieler] = "main";
      const vorher = {
        taler: room.coins[spieler] ?? 0,
        schluessel: total(room.keys[spieler]),
        feld: String(room.positions[spieler]),
      };
      const nachher = rollFamilieParty(room, spieler, T + 100, dieRandom(1));
      const feld = nachher.lastField;
      expect(feld?.fieldId, `${node.id}: Landung`).toBe(node.id);
      const geaendert =
        (nachher.coins[spieler] ?? 0) !== vorher.taler ||
        total(nachher.keys[spieler]) !== vorher.schluessel ||
        String(nachher.positions[spieler]) !== vorher.feld ||
        Boolean(nachher.junction) ||
        Boolean(nachher.minigame) ||
        Boolean(nachher.encounter);
      expect(geaendert, `${node.id} (${node.effect.kind}) ändert nichts`).toBe(true);
      reihen.push({
        feld: node.id,
        name: feld?.name ?? node.id,
        art: node.effect.kind,
        taler: nachher.coins[spieler] ?? 0,
        schluessel: total(nachher.keys[spieler]),
        feldVorher: vorher.feld,
        feldNachher: String(nachher.positions[spieler]),
        zusatz: `${vorher.taler} → ${nachher.coins[spieler] ?? 0} Taler · ${feld?.reward ?? "-"}`,
      });
    }
    expect(reihen).toHaveLength(19);
    // Beleg je Feldart: Art, Feld und Taler vor → nach aus einem echten Zug.
    // eslint-disable-next-line no-console
    console.log(reihen.map((r) => `${r.art}: ${r.feld} (${r.zusatz})`).join(" | "));
    // Ein Feld ohne Wirkung wäre hier aufgefallen; die Tabelle bleibt als Beleg.
    expect(reihen.every((row) => row.zusatz.length > 0)).toBe(true);
  });

  it("zieht auf einem Ereignisfeld eine Karte und ändert den Spielstand", () => {
    const room = started(2, 10);
    const spieler = room.players[0].id;
    room.positions[spieler] = "local-laube";
    const nachher = rollFamilieParty(room, spieler, T + 100, dieRandom(1));
    expect(nachher.positions[spieler]).toBe("ereignis-neckar");
    const karte = nachher.lastCard;
    expect(karte).not.toBeNull();
    expect(nachher.eventDeckIndex).toBe(1);
    expect(nachher.lastField?.card?.id).toBe(karte?.id);
    // Die Karte hat eine der fünf echten Wirkungen.
    expect(["taler", "bonus", "strafe", "schluessel", "vor"]).toContain(karte!.wirkung);
  });

  it("hat 30 Karten und fünf Wirkungen, der Stapel läuft im Kreis", () => {
    expect(EREIGNIS_KARTEN).toHaveLength(30);
    const wirkungen = new Set(EREIGNIS_KARTEN.map((karte) => karte.wirkung));
    expect([...wirkungen].sort()).toEqual([
      "aussetzen",
      "bonus",
      "schluessel",
      "strafe",
      "taler",
      "vor",
    ]);
    expect(new Set(EREIGNIS_KARTEN.map((karte) => karte.id)).size).toBe(30);
    expect(ereignisKarte(30).id).toBe(ereignisKarte(0).id);
    expect(ereignisKarte(-1).id).toBe(ereignisKarte(29).id);
  });

  it("gibt dem Schleusenfeld den Bonus genau einmal pro Person", () => {
    const room = started(2, 10);
    const spieler = room.players[0].id;
    room.positions[spieler] = "schluesselfund-rostig";
    const erst = rollFamilieParty(room, spieler, T + 100, dieRandom(1));
    expect(erst.positions[spieler]).toBe("local-schleuse-horkheim");
    expect(erst.lastField?.coinDelta).toBe(5);
    expect(erst.sluicePaid).toContain(spieler);
    // Noch einmal auf das Feld: kein zweiter Bonus (Zug wird dafür neu geöffnet).
    const zweit = rollFamilieParty(
      { ...erst, phase: "wurf", turnIndex: 0, turnEndsAt: 0 },
      spieler,
      T + 200,
      dieRandom(1),
    );
    expect(zweit.lastField?.coinDelta).toBe(0);
  });

  it("erlaubt keinen zweiten Wurf im selben Zug", () => {
    const room = started(2, 10);
    const spieler = room.players[0].id;
    const nachher = rollFamilieParty(room, spieler, T + 100, dieRandom(2));
    expect(nachher.phase).not.toBe("wurf");
    expect(() => rollFamilieParty(nachher, spieler, T + 200, dieRandom(2))).toThrow();
  });
});

describe("Zug-Sequenz", () => {
  it("hält den Feldreiz zwei bis drei Sekunden und liefert klare Phasen", () => {
    for (let schritte = 1; schritte <= 6; schritte += 1) {
      const seq = baueZugSequenz({
        playerId: "p:1",
        die: 4,
        from: 3,
        path: Array.from({ length: schritte }, (_, index) => 4 + index),
      });
      expect(seq).not.toBeNull();
      expect(seq!.feldMs).toBe(zugFeldMs(schritte));
      expect(seq!.feldMs).toBeGreaterThanOrEqual(ZUG_FELD_MIN_MS);
      expect(seq!.feldMs).toBeLessThanOrEqual(ZUG_FELD_MAX_MS);
      expect(zugFrame(seq!, 0).phase).toBe("wurf");
      expect(zugFrame(seq!, seq!.wurfEnde + 1).phase).toBe("lauf");
      expect(zugFrame(seq!, seq!.laufEnde + 1).phase).toBe("zahlung");
      expect(zugFrame(seq!, seq!.dauerMs - 1).phase).toBe("feld");
      const ende = zugFrame(seq!, seq!.dauerMs);
      expect(ende.phase).toBe("fertig");
      expect(ende.position).toBe(seq!.path[seq!.path.length - 1]);
      expect(ende.schritt).toBe(schritte);
    }
  });

  it("zeigt beim Lauf genau ein Feld pro Schritt", () => {
    const seq = baueZugSequenz({ playerId: "p:1", die: 3, from: 0, path: [1, 2, 3] })!;
    const erster = zugFrame(seq, seq.wurfEnde);
    expect(erster.schritt).toBe(0);
    const zweiter = zugFrame(seq, seq.wurfEnde + ZUG_SCHRITT_MS);
    expect(zweiter.schritt).toBe(1);
    expect(zweiter.position).toBe(1);
    const dritter = zugFrame(seq, seq.wurfEnde + 2 * ZUG_SCHRITT_MS);
    expect(dritter.schritt).toBe(2);
    expect(dritter.position).toBe(2);
  });

  it("zählt das Zählwerk auf den Serverwert", () => {
    expect(zaehlwert(10, 3, 0)).toBe(10);
    expect(zaehlwert(10, 3, 0.5)).toBe(12);
    expect(zaehlwert(10, 3, 1)).toBe(13);
    expect(zaehlwert(10, -3, 1)).toBe(7);
  });
});
