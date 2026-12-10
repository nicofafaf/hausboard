import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  FAMILIE_PARTY_ZOLL_WINDOW_MS,
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  resolveFamiliePartyField,
  rollFamilieParty,
  skipFamiliePartyPhase,
} from "./logic";
import {
  ZUG_FELD_MAX_MS,
  ZUG_FELD_MIN_MS,
  baueZugSequenz,
  type ZugTempo,
} from "./zug-sequenz";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

function started(tempo: ZugTempo = "normal", rounds = 20): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 20, tempo },
  });
  const joined = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
  const room = startRoom(joined, nico.id, T + 2) as FamiliePartyRoom;
  return { ...room, totalRounds: rounds };
}

function seq(schritte: number, tempo: ZugTempo = "normal") {
  const gebaut = baueZugSequenz(
    {
      playerId: nico.id,
      die: schritte,
      from: 0,
      path: Array.from({ length: schritte }, (_, index) => index + 1),
    },
    tempo,
  );
  if (!gebaut) throw new Error("Sequenz fehlt");
  return gebaut;
}

describe("Zugschleife – Messwerte aus Kriterium 1", () => {
  it("hält Würfel, Schritt und Feldbeat auf den vereinbarten Zeiten", () => {
    const normal = seq(3);
    expect(normal.wurfEnde).toBe(800);
    expect(normal.laufEnde).toBe(800 + 3 * 220);
    expect(normal.zahlungEnde).toBe(800 + 3 * 220 + 500);
    expect(normal.feldMs).toBe(2000 + 2 * 150);

    const flott = seq(3, "flott");
    expect(flott.wurfEnde).toBe(300);
    expect(flott.laufEnde).toBe(300 + 3 * 80);
    expect(flott.zahlungEnde).toBe(300 + 3 * 80 + 150);
    expect(flott.feldMs).toBe(500);
  });

  it("misst jede Zuglänge als echte Zahl", () => {
    const gemessen: Record<string, number> = {};
    for (const tempo of ["normal", "flott"] as const) {
      for (let schritte = 1; schritte <= 6; schritte += 1) {
        const s = seq(schritte, tempo);
        gemessen[`${tempo}-${schritte}`] = s.dauerMs;
        expect(s.dauerMs).toBe(s.zahlungEnde + s.feldMs);
        if (tempo === "normal") {
          expect(s.feldMs).toBeGreaterThanOrEqual(ZUG_FELD_MIN_MS);
          expect(s.feldMs).toBeLessThanOrEqual(ZUG_FELD_MAX_MS);
        } else {
          expect(s.dauerMs).toBeLessThanOrEqual(3000);
        }
      }
    }
    // Die Zahlen stehen im Testbericht; sie sind kein „passt“.
    expect(gemessen).toEqual({
      "normal-1": 3520,
      "normal-2": 3890,
      "normal-3": 4260,
      "normal-4": 4630,
      "normal-5": 5000,
      "normal-6": 5370,
      "flott-1": 1030,
      "flott-2": 1110,
      "flott-3": 1190,
      "flott-4": 1270,
      "flott-5": 1350,
      "flott-6": 1430,
    });
  });
});

describe("Zugschleife – der Server gibt die Phase frei", () => {
  it("sperrt das Feld bis turnEndsAt und löst es bei der Deadline selbst", () => {
    const room = started();
    const roll = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(roll.phase).toBe("feld");
    expect(roll.turnStartedAt).toBe(T + 10);
    expect(roll.turnEndsAt).toBeGreaterThan(roll.turnStartedAt);
    expect(() => resolveFamiliePartyField(roll, nico.id, roll.turnStartedAt + 10)).toThrow(
      /läuft noch/,
    );

    const danach = advanceFamilieParty(roll, roll.turnEndsAt);
    expect(danach.turnEndsAt).toBe(0);
    expect(danach.turnIndex).toBe(1);
    expect(danach.phase).toBe("wurf");
    expect(danach.turnIdleEndsAt).toBeGreaterThan(danach.turnStartedAt);
  });

  it("überspringt den Beat genau einmal, ohne doppelt zu buchen", () => {
    const room = started();
    const roll = rollFamilieParty(room, nico.id, T + 10, () => 0);
    const skipped = skipFamiliePartyPhase(roll, nico.id, roll.turnStartedAt + 100);

    expect(skipped.phase).toBe("wurf");
    expect(skipped.turnIndex).toBe(1);
    expect(skipped.coins[nico.id]).toBe(roll.coins[nico.id]);
    expect(skipped.keys[nico.id]).toEqual(roll.keys[nico.id]);
    expect(() => resolveFamiliePartyField(skipped, nico.id, skipped.turnStartedAt + 10)).toThrow();

    const viaDeadline = advanceFamilieParty(roll, roll.turnEndsAt);
    expect(viaDeadline.coins[nico.id]).toBe(skipped.coins[nico.id]);
    expect(viaDeadline.keys[nico.id]).toEqual(skipped.keys[nico.id]);
    expect(viaDeadline.turnIndex).toBe(skipped.turnIndex);
  });

  it("nimmt an der Gabelung nach der Deadline den Hauptweg", () => {
    const room = started();
    room.positions[nico.id] = "local-weindorf";
    const at = rollFamilieParty(room, nico.id, T + 10, () => 1 / 6);
    expect(at.phase).toBe("gabelung");
    expect(at.junctionEndsAt).toBeGreaterThan(at.turnEndsAt);

    expect(() =>
      chooseFamiliePartyJunction(at, nico.id, "local-scheuerberg", at.turnStartedAt + 10),
    ).toThrow(/unterwegs/);

    const spaet = advanceFamilieParty(at, at.junctionEndsAt);
    expect(spaet.junction).toBeNull();
    expect(spaet.phase).not.toBe("gabelung");
    expect(spaet.positions[nico.id]).toBe("local-ballei");
  });

  it("würfelt ohne Gerät nach turnIdleEndsAt selbst", () => {
    const room = started("flott");
    const spaet = advanceFamilieParty(room, room.turnIdleEndsAt);
    expect(spaet.lastRoll?.playerId).toBe(nico.id);
    expect(spaet.phase).not.toBe("wurf");
    expect(spaet.turnEndsAt).toBeGreaterThan(spaet.turnStartedAt);
  });
});

describe("Zugschleife – Flott hält die ganze Partie", () => {
  it("spielt ohne Gerät bis zum Ergebnis und bleibt unter 3 s je Zug", () => {
    let room = started("flott", 3);
    let now = T + 2;
    let guard = 0;
    let maxBeat = 0;

    while (room.phase !== "ergebnis" && guard < 1200) {
      guard += 1;
      if (room.turnEndsAt > 0) {
        maxBeat = Math.max(maxBeat, room.turnEndsAt - room.turnStartedAt);
      }
      if (room.zoll && room.zoll.offen === null) {
        now = Math.max(now + 1_000, room.zoll.at + FAMILIE_PARTY_ZOLL_WINDOW_MS + 1);
        room = advanceFamilieParty(room, now);
        continue;
      }
      now += 1_000;
      room = advanceFamilieParty(room, now);
      expect(room.tempo).toBe("flott");
    }

    const stand = `${room.phase} mg=${room.minigame?.status ?? "-"} zoll=${room.zoll?.offen} duel=${Boolean(room.duel)} turn=${room.turnEndsAt} idle=${room.turnIdleEndsAt} now=${now}`;
    expect(guard, stand).toBeLessThan(1200);
    expect(room.phase, stand).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(maxBeat).toBeGreaterThan(0);
    expect(maxBeat).toBeLessThanOrEqual(3000);
  });
});
