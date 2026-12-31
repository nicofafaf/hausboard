import { describe, expect, it } from "vitest";
import {
  ACTIVITY_FIELD_HOLD_MS,
  ACTIVITY_MOVE_STEP_MS,
} from "./brett-bewegung";
import {
  activityDueAt,
  advanceActivity,
  createActivityRoom,
  joinActivity,
  publicActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityTeam,
  startBoardActivity,
  voteActivityJury,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function lobby(rounds = 2): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, SELINA, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, SELINA.id, "t2", T0);
  room = setActivityTeam(room, LUKAS.id, "t1", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  return room;
}

function started(rounds = 2): ActivityRoom {
  return startBoardActivity(lobby(rounds), TV.id, T0 + 1000);
}

const die = (wert: number) => () => (wert - 0.5) / 6;

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return { ...room, players: room.players.map((player) => ({ ...player, lastSeenAt: at })) };
}

describe("Activity: Brettrunde – Würfeln und Laufen", () => {
  it("startet auf Start, erste Person in Lobby-Reihenfolge ist dran, noch kein Begriff", () => {
    const room = started();
    expect(room.phase).toBe("spiel");
    expect(room.step).toBe("wurf");
    expect(room.die).toBeNull();
    expect(room.move).toBeNull();
    expect(room.turnPlayerId).toBe(NICO.id);
    expect(room.teamId).toBe("t1");
    expect(room.round).toBe(1);
    expect(room.turnIndex).toBe(0);
    expect(room.winnerPlayerId).toBeNull();
    expect(room.term).toBeNull();
    expect(room.presenterId).toBeNull();
    expect(room.players.map((player) => player.feld)).toEqual([0, 0, 0]);

    const tv = publicActivity(room, "tv", T0 + 1001);
    expect(tv.term).toBeNull();
    expect(tv.step).toBe("wurf");
    expect(tv.die).toBeNull();
    expect(tv.turnPlayerId).toBe(NICO.id);
    expect(tv.nextPlayerId).toBe(SELINA.id);
    expect(tv.players.map((player) => player.feld)).toEqual([0, 0, 0]);
    expect(tv.turnPlayerId).toBe(NICO.id);

    const nico = publicActivity(room, "play", T0 + 1001, NICO.id);
    const selina = publicActivity(room, "play", T0 + 1001, SELINA.id);
    expect(nico.me?.isTurn).toBe(true);
    expect(selina.me?.isTurn).toBe(false);
    expect(nico.me?.feld).toBe(0);
    expect(nico.term).toBeNull();
  });

  it("nur die Person, die dran ist, darf würfeln; der Server liefert 1–6", () => {
    const room = started();
    expect(() => rollBoardActivity(room, SELINA.id, T0 + 1100, die(4))).toThrow(/nicht dran/);
    expect(() => rollBoardActivity(room, TV.id, T0 + 1100, die(4))).toThrow(/nicht dran/);
    expect(() => startBoardActivity(room, TV.id, T0 + 1100)).toThrow();

    const gerollt = rollBoardActivity(room, NICO.id, T0 + 1100, die(4));
    expect(gerollt.step).toBe("laufen");
    expect(gerollt.die).toBe(4);
    expect(gerollt.move).toMatchObject({
      playerId: NICO.id,
      from: 0,
      to: 4,
      die: 4,
      startedAt: T0 + 1100,
      endsAt: T0 + 1100 + 4 * ACTIVITY_MOVE_STEP_MS,
    });
    expect(() => rollBoardActivity(gerollt, NICO.id, T0 + 1200, die(2))).toThrow(/schon/);
    // Der TV sieht den Wurf, aber nie einen Begriff.
    const tv = publicActivity(gerollt, "tv", T0 + 1200);
    expect(tv.die).toBe(4);
    expect(tv.move?.to).toBe(4);
    expect(tv.term).toBeNull();
  });

  it("würfelt nur ganze Zahlen von 1 bis 6", () => {
    const room = started();
    for (const wert of [0, 0.2, 0.5, 0.99]) {
      const gerollt = rollBoardActivity(room, NICO.id, T0 + 1100, () => wert);
      expect(Number.isInteger(gerollt.die)).toBe(true);
      expect(gerollt.die).toBeGreaterThanOrEqual(1);
      expect(gerollt.die).toBeLessThanOrEqual(6);
    }
    expect(rollBoardActivity(room, NICO.id, T0 + 1100, () => 0.5).die).toBe(4);
  });

  it("läuft zeitgesteuert nach Serverzeit, zeigt das Zielfeld und öffnet auf Doppel die Karte", () => {
    const tStart = T0 + 1100;
    const gerollt = rollBoardActivity(started(), NICO.id, tStart, die(5));
    const ende = tStart + 5 * ACTIVITY_MOVE_STEP_MS;

    // Vor Ablauf der Serverzeit passiert nichts.
    expect(activityDueAt(gerollt)).toBe(ende);
    expect(advanceActivity(gerollt, ende - 1).step).toBe("laufen");

    const angekommen = advanceActivity(gerollt, ende);
    expect(angekommen.step).toBe("feld");
    expect(angekommen.players.find((player) => player.id === NICO.id)?.feld).toBe(5);
    expect(angekommen.nextAt).toBe(ende + ACTIVITY_FIELD_HOLD_MS);
    expect(angekommen.turnPlayerId).toBe(NICO.id);
    expect(activityDueAt(angekommen)).toBe(ende + ACTIVITY_FIELD_HOLD_MS);

    const tv = publicActivity(angekommen, "tv", ende + 100);
    expect(tv.die).toBe(5);
    expect(tv.players.find((player) => player.id === NICO.id)?.feld).toBe(5);
    expect(tv.nextPlayerId).toBe(SELINA.id);
    expect(tv.feldart).toBe("doppel");
    expect(activityDueAt(angekommen)).toBe(ende + ACTIVITY_FIELD_HOLD_MS);

    // Kurze Ruhe auf dem Feld: Feld 5 ist Doppel, also öffnet die Karte für Nico.
    expect(advanceActivity(angekommen, ende + ACTIVITY_FIELD_HOLD_MS - 1).step).toBe("feld");
    const karte = advanceActivity(angekommen, ende + ACTIVITY_FIELD_HOLD_MS);
    expect(karte.phase).toBe("spiel");
    expect(karte.step).toBe("karte");
    expect(karte.turnPlayerId).toBe(NICO.id);
    expect(karte.term).not.toBeNull();
    expect(karte.termPunkte).toBe(2);
    expect(karte.turnEndsAt).toBe(ende + ACTIVITY_FIELD_HOLD_MS + karte.turnMs);
    expect(activityDueAt(karte)).toBe(karte.turnEndsAt);
    expect(publicActivity(karte, "tv", 0).term).toBeNull();
    expect(publicActivity(karte, "play", 0, NICO.id).term?.term).toBe(karte.term?.term);
    expect(publicActivity(karte, "play", 0, SELINA.id).term).toBeNull();

    const jury = advanceActivity(frisch(karte, karte.turnEndsAt!), karte.turnEndsAt!);
    expect(jury.jury?.cause).toBe("zeit");
    const gegen = jury.jury!.eligible;
    let aufgeloest = voteActivityJury(jury, gegen[0]!, "verstoss", karte.turnEndsAt! + 50);
    if (aufgeloest.jury) {
      aufgeloest = voteActivityJury(aufgeloest, gegen[1]!, "verstoss", karte.turnEndsAt! + 100);
    }
    expect(aufgeloest.step).toBe("aufloesung");
    const weiter = advanceActivity(aufgeloest, aufgeloest.aufloesung!.endsAt);
    expect(weiter.phase).toBe("spiel");
    expect(weiter.step).toBe("wurf");
    expect(weiter.turnPlayerId).toBe(SELINA.id);
    expect(weiter.teamId).toBe("t2");
    expect(weiter.turnIndex).toBe(1);
    expect(weiter.round).toBe(1);
    expect(weiter.die).toBeNull();
    expect(weiter.move).toBeNull();

    const tvWeiter = publicActivity(weiter, "tv", karte.turnEndsAt! + 250);
    expect(tvWeiter.turnPlayerId).toBe(SELINA.id);
    expect(tvWeiter.nextPlayerId).toBe(LUKAS.id);
    expect(publicActivity(weiter, "play", 0, SELINA.id).me?.isTurn).toBe(true);
    expect(publicActivity(weiter, "play", 0, NICO.id).me?.isTurn).toBe(false);
  });

  it("hält die Reihenfolge der Lobby ein und läuft ohne Rundenlimit weiter", () => {
    // Die Lobby-Einstellung „1 Runde“ gilt für Activity nicht mehr: nach drei
    // Zügen ist nicht Schluss, die Reihenfolge wiederholt sich einfach.
    let room = started(1);
    const reihenfolge: string[] = [];
    let now = T0 + 2000;
    for (let zug = 0; zug < 6; zug += 1) {
      expect(room.phase).toBe("spiel");
      expect(room.step).toBe("wurf");
      reihenfolge.push(room.turnPlayerId!);
      room = rollBoardActivity(room, room.turnPlayerId!, now, die(1));
      now += ACTIVITY_MOVE_STEP_MS;
      room = advanceActivity(room, now);
      expect(room.step).toBe("feld");
      now = room.nextAt!;
      room = advanceActivity(room, now);
      if (room.step === "karte") {
        now = room.turnEndsAt!;
        room = advanceActivity(frisch(room, now), now);
        expect(room.jury?.cause).toBe("zeit");
        for (const stimme of room.jury!.eligible) {
          now += 10;
          room = voteActivityJury(room, stimme, "verstoss", now);
        }
        if (room.step === "aufloesung") {
          now = room.aufloesung!.endsAt;
          room = advanceActivity(room, now);
        }
      } else if (room.step === "ereignis") {
        now = room.nextAt!;
        room = advanceActivity(room, now);
      }
      now += 100;
    }
    expect(reihenfolge).toEqual([
      NICO.id,
      SELINA.id,
      LUKAS.id,
      NICO.id,
      SELINA.id,
      LUKAS.id,
    ]);
    expect(room.phase).toBe("spiel");
    expect(room.finished).toBe(false);
    expect(room.step).toBe("wurf");
    expect(room.turnPlayerId).toBe(NICO.id);
    expect(room.turnIndex).toBe(6);
    expect(room.teams.find((team) => team.id === "t1")?.feld).toBe(5);
    expect(room.teams.find((team) => team.id === "t2")?.feld).toBe(2);
  });

  it("am Ziel angekommen gewinnt die Person sofort, auch wenn der Wurf darüber hinausgeht", () => {
    let room = started(1);
    room = {
      ...room,
      teams: room.teams.map((team) => (team.id === "t1" ? { ...team, feld: 30 } : team)),
    };
    let now = T0 + 5000;
    room = rollBoardActivity(room, NICO.id, now, die(4));
    expect(room.move).toMatchObject({ from: 30, to: 31, die: 4 });
    expect(room.move!.endsAt).toBe(now + ACTIVITY_MOVE_STEP_MS);
    now = room.move!.endsAt;
    room = advanceActivity(room, now);
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.step).toBeNull();
    expect(room.turnPlayerId).toBeNull();
    expect(room.winnerPlayerId).toBe(NICO.id);
    expect(room.winnerIds).toEqual([NICO.id]);
    expect(room.players.find((player) => player.id === NICO.id)?.feld).toBe(31);
    expect(activityDueAt(room)).toBeNull();
  });
});
