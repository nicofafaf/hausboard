import { describe, expect, it } from "vitest";
import {
  ACTIVITY_TEST_BOT_DELAY_MS,
  ACTIVITY_TEST_BOT_ID,
  ACTIVITY_TEST_BOT_VOTE_MS,
  ACTIVITY_TEST_SPIELER_ID,
  ACTIVITY_TEST_TURN_MS,
  ACTIVITY_TEST_ZIEL,
  activityCanStart,
  advanceActivity,
  createActivityRoom,
  endTestRound,
  joinActivity,
  publicActivity,
  startActivity,
  startTestRound,
  testActivityAction,
  type ActivityRoom,
} from "./engine";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const random = () => 0.37;

function tvLobby(withNico = true): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  if (withNico) room = joinActivity(room, NICO, T0);
  return room;
}

describe("Activity: Testrunde für eine Person", () => {
  it("ergänzt die Gegenrolle als Test-Person, lässt normale Partien unberührt", () => {
    const lobby = tvLobby();
    const room = startTestRound(lobby, TV.id, T0, random);
    expect(room.testmodus).toBe(true);
    expect(room.party).toBe(true);
    expect(room.phase).toBe("spiel");
    expect(room.zielPunkte).toBe(ACTIVITY_TEST_ZIEL);
    expect(room.turnMs).toBe(ACTIVITY_TEST_TURN_MS);
    expect(room.players).toHaveLength(2);
    expect(room.players.find((p) => p.id === NICO.id)?.teamId).toBe("t1");
    const bot = room.players.find((p) => p.id === ACTIVITY_TEST_BOT_ID);
    expect(bot?.name).toBe("Test-Person");
    expect(bot?.teamId).toBe("t2");
    expect(bot?.bereit).toBe(true);
    expect(room.presenterId).toBe(NICO.id);
    expect(room.turnEndsAt).toBe(room.turnStartedAt! + ACTIVITY_TEST_TURN_MS);
    expect(publicActivity(room, "tv").testmodus).toBe(true);
    expect(publicActivity(room, "tv").term).toBeNull();
    expect(JSON.stringify(publicActivity(room, "tv"))).not.toContain(room.term!.term);
    expect(publicActivity(room, "play", T0, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(room, "play", T0, NICO.id).players.find((p) => p.id === ACTIVITY_TEST_BOT_ID)?.test).toBe(true);

    const normal = startActivity(
      (() => {
        let l = createActivityRoom(TV, "9999", T0);
        l = { ...l, players: [], hostId: TV.id, hold: true };
        l = joinActivity(l, NICO, T0);
        l = joinActivity(l, { id: "p:lukas", name: "Lukas", guest: false }, T0);
        l = {
          ...l,
          players: l.players.map((p, i) => ({ ...p, teamId: i === 0 ? "t1" : "t2", bereit: true })),
        };
        return l;
      })(),
      TV.id,
      T0,
      random,
    );
    expect(normal.testmodus).toBe(false);
    expect(publicActivity(normal, "tv").term).toBeNull();
    expect(() => testActivityAction(normal, TV.id, "erraten", T0)).toThrow(/keine Testrunde/);
  });

  it("ohne Handy übernimmt eine Test-Person die eine Rolle, die Gegenrolle bleibt automatisch", () => {
    const room = startTestRound(tvLobby(false), TV.id, T0, random);
    expect(room.players.map((p) => p.id).sort()).toEqual([ACTIVITY_TEST_BOT_ID, ACTIVITY_TEST_SPIELER_ID].sort());
    expect(room.presenterId).toBe(ACTIVITY_TEST_SPIELER_ID);
    expect(activityCanStart({ ...room, phase: "lobby" })).toBe(true);
  });

  it("läuft durch Erraten, Jury, Timer, Enthüllung, Punkte, Rundenende und Sieg", () => {
    let room = startTestRound(tvLobby(), TV.id, T0 + 100, random);
    const bot = room.players.find((p) => p.id === ACTIVITY_TEST_BOT_ID)!;
    const score = (state: ActivityRoom, teamId: string) =>
      state.teams.find((team) => team.id === teamId)?.score ?? 0;

    // 1. Erraten am Handy (oder TV): Jury öffnet, Timer steht, Test-Person stimmt automatisch zu.
    const erratenAt = T0 + 1_000;
    room = testActivityAction(room, TV.id, "erraten", erratenAt);
    expect(room.jury?.eligible).toEqual([bot.id]);
    expect(room.jury?.term.term).toBe(room.term?.term);
    // Normale Jury: Begriff sofort für TV und Jury-Handys sichtbar.
    expect(publicActivity(room, "tv", erratenAt).term?.term).toBe(room.jury!.term.term);
    expect(publicActivity(room, "play", erratenAt, NICO.id).term?.term).toBe(room.jury?.term.term);
    expect(publicActivity(room, "play", erratenAt, bot.id).term?.term).toBe(room.jury!.term.term);
    expect(publicActivity(room, "play", erratenAt, bot.id).jury?.canVote).toBe(true);
    expect(room.turnEndsAt).toBe(erratenAt);
    const vorBot = advanceActivity(room, erratenAt + ACTIVITY_TEST_BOT_VOTE_MS - 50);
    expect(vorBot.jury).not.toBeNull();
    room = advanceActivity(room, erratenAt + ACTIVITY_TEST_BOT_VOTE_MS + 10);
    expect(room.jury).toBeNull();
    expect(score(room, "t1")).toBe(1);
    expect(room.phase).toBe("spiel");

    // 2. Timer läuft ab: Zeit-Jury, Test-Person stimmt zu, Punkt, dann Rundenende mit Enthüllung.
    expect(room.turnEndsAt).not.toBeNull();
    room = advanceActivity(room, room.turnEndsAt!);
    expect(room.jury?.cause).toBe("zeit");
    expect(room.jury?.eligible).toEqual([bot.id]);
    room = advanceActivity(room, room.jury!.startedAt + ACTIVITY_TEST_BOT_VOTE_MS + 10);
    expect(score(room, "t1")).toBe(2);
    expect(room.phase).toBe("zug_ende");
    expect(room.pauseTerm?.term).toBeTruthy();
    expect(publicActivity(room, "tv").aufloesung).toBeNull();
    expect(JSON.stringify(publicActivity(room, "tv"))).not.toContain(room.pauseTerm!.term);
    expect(publicActivity(room, "play", room.updatedAt, NICO.id).aufloesung?.term).toBe(room.pauseTerm?.term);
    expect(publicActivity(room, "play", room.updatedAt, bot.id).aufloesung).toBeNull();

    // 3. Nächster Zug über den TV-Knopf „Weiter“: Test-Person zeigt, stellt sich vor und die eine Person stimmt mit Verstoß ab.
    room = testActivityAction(room, TV.id, "weiter", room.nextAt ?? room.updatedAt);
    expect(room.phase).toBe("spiel");
    expect(room.teamId).toBe("t2");
    room = advanceActivity(room, room.nextAt ?? room.updatedAt);
    // Die Test-Person zeigt: kein Begriff am TV und keiner am Handy der Zuschauerin.
    expect(JSON.stringify(publicActivity(room, "tv", room.updatedAt))).not.toContain(room.term!.term);
    expect(publicActivity(room, "play", room.updatedAt, NICO.id).term).toBeNull();
    expect(room.presenterId).toBe(bot.id);
    const botStart = room.termShownAt!;
    room = {
      ...room,
      players: room.players.map((player) => ({ ...player, lastSeenAt: botStart })),
    };
    room = advanceActivity(room, botStart + ACTIVITY_TEST_BOT_DELAY_MS + 10);
    expect(room.jury?.eligible).toEqual([NICO.id]);
    expect(room.presenterId).toBe(bot.id);
    room = testActivityAction(room, TV.id, "juryVerstoss", room.jury!.startedAt + 20);
    expect(room.jury).toBeNull();
    expect(score(room, "t2")).toBe(0);
    expect(room.phase).toBe("zug_ende");
    expect(room.pauseTerm?.term).toBeTruthy();

    // 4. Dritter Zug: die eine Person errät, Test-Person stimmt zu, Zielpunktzahl → Sieg.
    room = advanceActivity(room, room.nextAt!);
    room = advanceActivity(room, room.updatedAt);
    expect(room.presenterId).toBe(NICO.id);
    room = {
      ...room,
      players: room.players.map((player) => ({ ...player, lastSeenAt: room.updatedAt })),
    };
    room = testActivityAction(room, TV.id, "erraten", room.updatedAt + 50);
    room = advanceActivity(room, room.jury!.startedAt + ACTIVITY_TEST_BOT_VOTE_MS + 10);
    expect(room.phase).toBe("ergebnis");
    expect(room.winnerIds).toEqual(["t1"]);
    expect(score(room, "t1")).toBe(ACTIVITY_TEST_ZIEL);
    expect(publicActivity(room, "tv").testmodus).toBe(true);

    // 5. Zurück in die Lobby: keine Test-Reste, keine Punkte, normale Regeln wieder da.
    const lobby = endTestRound(room, TV.id, T0 + 90_000);
    expect(lobby.phase).toBe("lobby");
    expect(lobby.testmodus).toBe(false);
    expect(lobby.players.map((p) => p.id)).toEqual([NICO.id]);
    expect(lobby.players.every((p) => p.punkte === 0)).toBe(true);
    expect(lobby.teams.every((team) => team.score === 0)).toBe(true);
    expect(lobby.term).toBeNull();
    expect(lobby.jury ?? null).toBeNull();
    expect(lobby.turnMs).toBe(60_000);
    expect(lobby.zielPunkte).toBe(15);
    expect(lobby.hold).toBe(true);
    expect(lobby.party).toBe(false);
  });

  it("nimmt während der Testrunde keine weiteren Handys auf und endet nur über den TV", () => {
    const room = startTestRound(tvLobby(), TV.id, T0, random);
    expect(() => joinActivity(room, { id: "p:lukas", name: "Lukas", guest: false }, T0)).toThrow(/Testrunde/);
    expect(() => endTestRound(room, TV.id, T0)).toThrow(/läuft noch/);
    expect(() => testActivityAction(room, "p:nico", "erraten", T0)).toThrow(/Nur der Fernseher/);
  });
});
