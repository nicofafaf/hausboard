import { describe, expect, it } from "vitest";
import {
  ACTIVITY_JURY_MS,
  activityDueAt,
  advanceActivity,
  claimActivityPresenter,
  createActivityRoom,
  errateActivity,
  joinActivity,
  publicActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityTeam,
  startActivity,
  startBoardActivity,
  voteActivityJury,
  type ActivityRoom,
} from "./engine";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const CLARA = { id: "p:clara", name: "Clara", guest: true };
const EMIL = { id: "p:emil", name: "Emil", guest: true };

/** Team-Partie: Selina + Nico in Team A, Clara + Emil in Team B. */
function partyRoom(): ActivityRoom {
  let room = createActivityRoom(SELINA, "1234", T0);
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, CLARA, T0);
  room = joinActivity(room, EMIL, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, CLARA.id, "t2", T0);
  room = setActivityTeam(room, EMIL.id, "t2", T0);
  room = {
    ...room,
    hold: true,
    party: true,
    zielPunkte: 5,
    players: room.players.map((player) => ({ ...player, bereit: true })),
  };
  const started: ActivityRoom = {
    ...startActivity(room, room.hostId, T0, () => 0.37),
    party: true,
    zielPunkte: 5,
  };
  return claimActivityPresenter(started, SELINA.id, T0 + 100);
}

const die = (wert: number) => () => (wert - 0.5) / 6;

function brettKarte(): { room: ActivityRoom; now: number } {
  let room = startBoardActivity(
    (() => {
      let lobby = createActivityRoom(TV, "4321", T0);
      lobby = { ...lobby, players: [], hostId: TV.id, hold: true };
      lobby = joinActivity(lobby, NICO, T0);
      lobby = joinActivity(lobby, LUKAS, T0);
      lobby = setActivityFigur(lobby, NICO.id, "funke", "messing", T0);
      lobby = setActivityFigur(lobby, LUKAS.id, "feder", "licht", T0);
      return lobby;
    })(),
    TV.id,
    T0 + 1000,
  );
  const now = T0 + 5000;
  room = rollBoardActivity(room, NICO.id, now, die(1));
  room = advanceActivity(room, room.move!.endsAt);
  const cardAt = room.nextAt!;
  room = advanceActivity(room, cardAt);
  expect(room.step).toBe("karte");
  return { room, now: cardAt };
}

describe("Activity: Anti-Schummel-Jury (Team-Partie)", () => {
  it("Erraten stoppt den Timer, der Begriff bleibt am Handy der darstellenden Person, und nur das gegnerische Team stimmt ab", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    const juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    expect(juryRoom.jury).not.toBeNull();
    expect(juryRoom.turnEndsAt).toBe(stop);
    expect(juryRoom.jury!.endsAt).toBe(stop + ACTIVITY_JURY_MS);
    expect(activityDueAt(juryRoom)).toBe(stop + ACTIVITY_JURY_MS);
    // Der Timer steht: vor Ablauf der 6 s ändert advance nichts.
    expect(advanceActivity(juryRoom, stop + ACTIVITY_JURY_MS - 1)).toBe(juryRoom);

    const tv = publicActivity(juryRoom, "tv", stop + 100);
    expect(tv.term).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(room.term!.term);
    expect(tv.jury?.voters.map((voter) => voter.name).sort()).toEqual(["Clara", "Emil"]);
    expect(tv.jury?.voters.every((voter) => voter.hasVoted === false)).toBe(true);
    expect(tv.jury?.canVote).toBe(false);
    expect(JSON.stringify(tv)).not.toContain("verstoss");

    // Darsteller und eigenes Team dürfen nicht abstimmen.
    const nico = publicActivity(juryRoom, "play", stop + 100, NICO.id);
    expect(nico.jury?.canVote).toBe(false);
    expect(() => voteActivityJury(juryRoom, NICO.id, "ok", stop + 200)).toThrow();
    expect(() => voteActivityJury(juryRoom, SELINA.id, "verstoss", stop + 200)).toThrow();
    expect(() => voteActivityJury(juryRoom, LUKAS.id, "ok", stop + 200)).toThrow();

    const clara = publicActivity(juryRoom, "play", stop + 100, CLARA.id);
    expect(clara.jury?.canVote).toBe(true);
    expect(clara.term).toBeNull();
    expect(JSON.stringify(clara)).not.toContain(room.term!.term);

    // Nur die darstellende Person sieht den Begriff auf ihrem Handy.
    const selina = publicActivity(juryRoom, "play", stop + 100, SELINA.id);
    expect(selina.term?.term).toBe(room.term!.term);
    expect(selina.jury?.canVote).toBe(false);
  });

  it("Gleichstand ergibt OK: ein OK und eine Gegenstimme geben den Punkt", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "ok", stop + 500, room.term!.id);
    expect(juryRoom.jury?.votes).toHaveLength(1);
    // Noch offen, solange Emil nicht gestimmt hat und keine Mehrheit gegen den Darsteller steht.
    expect(juryRoom.jury).not.toBeNull();
    juryRoom = voteActivityJury(juryRoom, EMIL.id, "verstoss", stop + 900, room.term!.id);
    expect(juryRoom.jury).toBeNull();
    expect(juryRoom.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(juryRoom.currentTurn).toEqual({ points: 1, terms: 1 });
    // Vor Ablauf der Zugzeit geht es mit dem nächsten Begriff und der Restzeit weiter.
    expect(juryRoom.phase).toBe("spiel");
    expect(juryRoom.term!.id).not.toBe(room.term!.id);
    expect(juryRoom.turnEndsAt).toBe(stop + 900 + (room.turnEndsAt! - stop));
    expect(publicActivity(juryRoom, "tv", stop + 1000).jury).toBeNull();
  });

  it("Mehrheit Verstoß ergibt keinen Punkt und keinen Fortschritt", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "verstoss", stop + 500, room.term!.id);
    expect(juryRoom.jury).not.toBeNull();
    juryRoom = voteActivityJury(juryRoom, EMIL.id, "verstoss", stop + 800, room.term!.id);
    expect(juryRoom.jury).toBeNull();
    expect(juryRoom.teams.find((team) => team.id === "t1")?.score).toBe(0);
    expect(juryRoom.teams.find((team) => team.id === "t2")?.score).toBe(0);
    expect(juryRoom.lastTurn?.points).toBe(0);
    expect(juryRoom.phase).toBe("zug_ende");
    expect(juryRoom.term).toBeNull();
  });

  it("eine einzige Gegenstimme ohne weitere Stimme ist keine Mehrheit; das Timeout entscheidet OK", () => {
    const room = partyRoom();
    const stop = room.turnEndsAt!;
    const juryRoom0 = advanceActivity(room, stop);
    expect(juryRoom0.jury?.cause).toBe("zeit");
    let juryRoom = voteActivityJury(juryRoom0, CLARA.id, "verstoss", stop + 500, room.term!.id);
    expect(juryRoom.jury?.votes).toHaveLength(1);
    expect(advanceActivity(juryRoom, juryRoom.jury!.endsAt - 1).jury).not.toBeNull();
    const danach = advanceActivity(juryRoom, juryRoom.jury!.endsAt);
    expect(danach.jury).toBeNull();
    expect(danach.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(danach.lastTurn).toMatchObject({ points: 1, terms: 1 });
    expect(danach.phase).toBe("zug_ende");
    expect(danach.pauseTerm?.term).toBe(room.term!.term);
  });

  it("ohne Stimme gilt nach 6 Sekunden automatisch OK", () => {
    const room = partyRoom();
    const stop = room.turnEndsAt!;
    const juryRoom0 = advanceActivity(room, stop);
    expect(juryRoom0.jury?.cause).toBe("zeit");
    expect(advanceActivity(juryRoom0, stop + ACTIVITY_JURY_MS - 1).jury).not.toBeNull();
    const danach = advanceActivity(juryRoom0, stop + ACTIVITY_JURY_MS);
    expect(danach.jury).toBeNull();
    expect(danach.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(danach.phase).toBe("zug_ende");
    expect(danach.lastTurn).toMatchObject({ points: 1, terms: 1 });
  });

  it("doppelte Stimme zählt einmal, nach Ablauf ist keine Änderung mehr möglich", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "verstoss", stop + 300, room.term!.id);
    const nochmal = voteActivityJury(juryRoom, CLARA.id, "verstoss", stop + 400, room.term!.id);
    expect(nochmal.jury?.votes).toHaveLength(1);
    const nochmalOk = voteActivityJury(juryRoom, CLARA.id, "ok", stop + 500, room.term!.id);
    expect(nochmalOk.jury?.votes).toHaveLength(1);
    expect(nochmalOk.jury?.votes[0]?.vote).toBe("verstoss");
    expect(() => voteActivityJury(juryRoom, EMIL.id, "ok", stop + ACTIVITY_JURY_MS, room.term!.id)).toThrow(
      /vorbei/,
    );
    expect(() => voteActivityJury(juryRoom, EMIL.id, "ok", stop + ACTIVITY_JURY_MS + 500, room.term!.id)).toThrow();
  });

  it("Timer erreicht 0:00: der Server startet die Jury, der TV zeigt den Begriff auch dann nicht", () => {
    const room = partyRoom();
    const vorher = publicActivity(room, "tv", room.turnEndsAt! - 1);
    expect(vorher.jury).toBeNull();
    expect(JSON.stringify(vorher)).not.toContain(room.term!.term);

    const beiNull = advanceActivity(room, room.turnEndsAt!);
    expect(beiNull.phase).toBe("spiel");
    expect(beiNull.jury?.cause).toBe("zeit");
    expect(beiNull.turnEndsAt).toBe(room.turnEndsAt);
    const tv = publicActivity(beiNull, "tv", room.turnEndsAt!);
    expect(tv.jury?.art).toBe("party");
    expect(tv.term).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(room.term!.term);
  });
});

describe("Activity: Anti-Schummel-Jury (Brettkarte)", () => {
  it("Erraten mit Restzeit geht mit der Restzeit weiter; Zeitablauf öffnet die Jury", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    const erste = room.term!;
    let juryRoom = errateActivity(room, SELINA.id, stop, erste.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "ok", stop + 500, erste.id);
    juryRoom = voteActivityJury(juryRoom, EMIL.id, "ok", stop + 700, erste.id);
    expect(juryRoom.phase).toBe("spiel");
    expect(juryRoom.jury).toBeNull();
    expect(juryRoom.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(juryRoom.term!.id).not.toBe(erste.id);
    expect(juryRoom.turnEndsAt).toBe(stop + 700 + (room.turnEndsAt! - stop));
  });

  it("Erraten und Zeitablauf öffnen die Jury; OK bringt Punkt und Feld, Verstoß nicht", () => {
    const { room, now } = brettKarte();
    const basisFeld = room.players.find((player) => player.id === NICO.id)!.feld;
    const basisPunkte = room.players.find((player) => player.id === NICO.id)!.punkte;
    const stop = now + 4000;
    const mitJury = errateActivity(room, NICO.id, stop, room.term!.id);
    expect(mitJury.jury?.art).toBe("brett");
    expect(mitJury.step).toBe("karte");
    expect(mitJury.turnEndsAt).toBe(stop);
    const tv = publicActivity(mitJury, "tv", stop + 20);
    expect(tv.jury?.voters.map((voter) => voter.name)).toEqual(["Lukas"]);
    expect(JSON.stringify(tv)).not.toContain(room.term!.term);
    expect(publicActivity(mitJury, "play", stop + 20, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(mitJury, "play", stop + 20, LUKAS.id).term).toBeNull();
    expect(() => voteActivityJury(mitJury, NICO.id, "ok", stop + 50)).toThrow();
    // Lukas stimmt zu → Figur zieht ein Feld, ein Punkt.
    const okRoom = voteActivityJury(mitJury, LUKAS.id, "ok", stop + 500, room.term!.id);
    expect(okRoom.jury).toBeNull();
    expect(okRoom.players.find((player) => player.id === NICO.id)?.feld).toBeGreaterThanOrEqual(basisFeld);
    expect(okRoom.players.find((player) => player.id === NICO.id)?.punkte).toBe(basisPunkte + 1);

    // Gegenstimme → kein Feld, kein Punkt.
    const { room: room2, now: now2 } = brettKarte();
    const feld2 = room2.players.find((player) => player.id === NICO.id)!.feld;
    const punkte2 = room2.players.find((player) => player.id === NICO.id)!.punkte;
    let jury2 = errateActivity(room2, NICO.id, now2 + 4000, room2.term!.id);
    jury2 = voteActivityJury(jury2, LUKAS.id, "verstoss", now2 + 4500, room2.term!.id);
    expect(jury2.jury).toBeNull();
    expect(jury2.players.find((player) => player.id === NICO.id)?.feld).toBe(feld2);
    expect(jury2.players.find((player) => player.id === NICO.id)?.punkte).toBe(punkte2);

    // Zeitablauf öffnet die Jury; Timeout ergibt OK.
    const { room: room3, now: now3 } = brettKarte();
    const punkte3 = room3.players.find((player) => player.id === NICO.id)!.punkte;
    const zeit = advanceActivity(room3, room3.turnEndsAt!);
    expect(zeit.step).toBe("karte");
    expect(zeit.jury?.cause).toBe("zeit");
    expect(JSON.stringify(publicActivity(zeit, "tv", now3 + 1))).not.toContain(room3.term!.term);
    const danach = advanceActivity(zeit, zeit.jury!.endsAt);
    expect(danach.jury).toBeNull();
    expect(danach.players.find((player) => player.id === NICO.id)?.punkte).toBe(punkte3 + 1);
  });
});
