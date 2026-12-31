import { describe, expect, it } from "vitest";
import {
  ACTIVITY_AUFLOESUNG_MS,
  ACTIVITY_JURY_MS,
  ACTIVITY_JURY_VERLAENGERUNG_MS,
  activityDueAt,
  advanceActivity,
  claimActivityPresenter,
  createActivityRoom,
  errateActivity,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityModus,
  setActivityTeam,
  startActivity,
  startBoardActivity,
  ueberschreibeJuryActivity,
  voteActivityJury,
  waehleRisiko,
  type ActivityRoom,
} from "./engine";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const CLARA = { id: "p:clara", name: "Clara", guest: true };
const EMIL = { id: "p:emil", name: "Emil", guest: true };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return { ...room, players: room.players.map((player) => ({ ...player, lastSeenAt: at })) };
}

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
  return frisch(claimActivityPresenter(started, SELINA.id, T0 + 100), T0 + 5000);
}

const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/** Klassik mit zwei Teams: Nico (Team 1) wählt Risiko 4 und hat die Karte. */
function klassikKarte(): { room: ActivityRoom; now: number } {
  let room = createActivityRoom(TV, "4321", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "feder", "licht", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
  const now = T0 + 5000;
  room = waehleRisiko(room, NICO.id, 4, now, seeded());
  expect(room.step).toBe("karte");
  return { room: frisch(room, now + 1000), now };
}

describe("Activity: Anti-Schummel-Jury (Team-Partie)", () => {
  it("Erraten stoppt den Timer; TV und Jury-Handys sehen den Begriff, das eigene Team nicht", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    const juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    expect(juryRoom.jury).not.toBeNull();
    expect(juryRoom.turnEndsAt).toBe(stop);
    expect(juryRoom.jury!.endsAt).toBe(stop + ACTIVITY_JURY_MS);
    expect(activityDueAt(juryRoom)).toBe(stop + ACTIVITY_JURY_MS);
    expect(advanceActivity(juryRoom, stop + ACTIVITY_JURY_MS - 1)).toBe(juryRoom);

    const tv = publicActivity(juryRoom, "tv", stop + 100);
    expect(tv.term?.term).toBe(room.term!.term);
    expect(tv.jury?.voters.map((voter) => voter.name).sort()).toEqual(["Clara", "Emil"]);
    expect(tv.jury?.voters.every((voter) => voter.hasVoted === false)).toBe(true);
    expect(tv.jury?.canVote).toBe(false);
    expect(JSON.stringify(tv)).not.toContain("verstoss");

    // Darsteller und eigenes Team dürfen nicht abstimmen und sehen den Begriff nicht.
    const nico = publicActivity(juryRoom, "play", stop + 100, NICO.id);
    expect(nico.jury?.canVote).toBe(false);
    expect(nico.term).toBeNull();
    expect(() => voteActivityJury(juryRoom, NICO.id, "ok", stop + 200)).toThrow();
    expect(() => voteActivityJury(juryRoom, SELINA.id, "verstoss", stop + 200)).toThrow();

    const clara = publicActivity(juryRoom, "play", stop + 100, CLARA.id);
    expect(clara.jury?.canVote).toBe(true);
    expect(clara.term?.term).toBe(room.term!.term);

    const selina = publicActivity(juryRoom, "play", stop + 100, SELINA.id);
    expect(selina.term?.term).toBe(room.term!.term);
    expect(selina.jury?.canVote).toBe(false);
    expect(selina.jury?.eligible).toBe(false);
  });

  it("Gleichstand ergibt OK: ein OK und eine Gegenstimme geben den Punkt", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "ok", stop + 500, room.term!.id);
    expect(juryRoom.jury?.votes).toHaveLength(1);
    expect(juryRoom.jury).not.toBeNull();
    juryRoom = voteActivityJury(juryRoom, EMIL.id, "verstoss", stop + 900, room.term!.id);
    expect(juryRoom.jury).toBeNull();
    expect(juryRoom.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(juryRoom.currentTurn).toEqual({ points: 1, terms: 1 });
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
    expect(juryRoom.phase).toBe("zug_ende");
  });

  it("fehlende Stimmen sind Enthaltung: eine Gegenstimme bei einer Enthaltung ist Verstoß", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "verstoss", stop + 500, room.term!.id);
    expect(juryRoom.jury).not.toBeNull();
    const danach = advanceActivity(juryRoom, stop + ACTIVITY_JURY_MS);
    expect(danach.jury).toBeNull();
    expect(danach.teams.find((team) => team.id === "t1")?.score).toBe(0);
    expect(danach.phase).toBe("zug_ende");
  });

  it("eine einzige Gegenstimme wird nicht vorschnell aufgelöst; Timeout entscheidet nach abgegebenen Stimmen", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(juryRoom, CLARA.id, "verstoss", stop + 1000, room.term!.id);
    expect(juryRoom.jury).not.toBeNull();
    expect(advanceActivity(juryRoom, juryRoom.jury!.endsAt - 1).jury).not.toBeNull();
    const danach = advanceActivity(juryRoom, juryRoom.jury!.endsAt);
    expect(danach.jury).toBeNull();
    expect(danach.teams.find((team) => team.id === "t1")?.score).toBe(0);
  });

  it("später Verstoß in den letzten 2 s verlängert die Jury einmalig um 2 s", () => {
    const room = partyRoom();
    const stop = T0 + 5000;
    let juryRoom = errateActivity(room, SELINA.id, stop, room.term!.id);
    juryRoom = voteActivityJury(
      juryRoom,
      CLARA.id,
      "verstoss",
      stop + ACTIVITY_JURY_MS - 1500,
      room.term!.id,
    );
    expect(juryRoom.jury?.verlaengert).toBe(true);
    expect(juryRoom.jury?.endsAt).toBe(stop + ACTIVITY_JURY_MS + ACTIVITY_JURY_VERLAENGERUNG_MS);
    expect(activityDueAt(juryRoom)).toBe(juryRoom.jury?.endsAt);
    // Zweite späte Gegenstimme verlängert nicht noch einmal.
    juryRoom = voteActivityJury(
      juryRoom,
      EMIL.id,
      "ok",
      stop + ACTIVITY_JURY_MS - 500,
      room.term!.id,
    );
    expect(juryRoom.jury).toBeNull();
    expect(juryRoom.teams.find((team) => team.id === "t1")?.score).toBe(1);
  });

  it("ohne Stimme gilt nach 6 Sekunden automatisch OK", () => {
    const room = partyRoom();
    const stop = room.turnEndsAt!;
    const juryRoom0 = advanceActivity(frisch(room, stop), stop);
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
    expect(() =>
      voteActivityJury(juryRoom, EMIL.id, "ok", stop + ACTIVITY_JURY_MS, room.term!.id),
    ).toThrow(/vorbei/);
    expect(() =>
      voteActivityJury(juryRoom, EMIL.id, "ok", stop + ACTIVITY_JURY_MS + 500, room.term!.id),
    ).toThrow();
  });

  it("Timer erreicht 0:00: der Server startet die Jury, der TV sieht den Begriff jetzt", () => {
    const room = partyRoom();
    const vorher = publicActivity(room, "tv", room.turnEndsAt! - 1);
    expect(vorher.jury).toBeNull();
    expect(JSON.stringify(vorher)).not.toContain(room.term!.term);

    const beiNull = advanceActivity(frisch(room, room.turnEndsAt!), room.turnEndsAt!);
    expect(beiNull.phase).toBe("spiel");
    expect(beiNull.jury?.cause).toBe("zeit");
    expect(beiNull.turnEndsAt).toBe(room.turnEndsAt);
    const tv = publicActivity(beiNull, "tv", room.turnEndsAt!);
    expect(tv.jury?.art).toBe("party");
    expect(tv.term?.term).toBe(room.term!.term);
  });
});

describe("Activity: Anti-Schummel-Jury (Brettkarte, Klassik)", () => {
  it("Erraten öffnet direkt die Jury; OK bringt Risiko-Felder, Verstoß nicht", () => {
    const { room, now } = klassikKarte();
    const stop = now + 4000;
    const mitJury = errateActivity(room, NICO.id, stop, room.term!.id);
    expect(mitJury.jury?.art).toBe("brett");
    expect(mitJury.step).toBe("karte");
    expect(mitJury.jury?.eligible).toEqual([LUKAS.id]);
    expect(mitJury.jury?.endsAt).toBe(stop + ACTIVITY_JURY_MS);
    expect(mitJury.turnEndsAt).toBe(stop);

    const tv = publicActivity(mitJury, "tv", stop + 20);
    expect(tv.term?.term).toBe(room.term!.term);
    expect(tv.jury?.voters.map((voter) => voter.name)).toEqual(["Lukas"]);
    expect(publicActivity(mitJury, "play", stop + 20, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(mitJury, "play", stop + 20, LUKAS.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(mitJury, "play", stop + 20, LUKAS.id).jury?.canVote).toBe(true);
    expect(() => voteActivityJury(mitJury, NICO.id, "ok", stop + 50)).toThrow();

    // Lukas stimmt zu → Figur zieht 4 Felder, 4 Punkte, erst nach der Auflösung ist der nächste Zug dran.
    const okRoom = voteActivityJury(mitJury, LUKAS.id, "ok", stop + 500, room.term!.id);
    expect(okRoom.jury).toBeNull();
    expect(okRoom.step).toBe("aufloesung");
    expect(okRoom.aufloesung?.art).toBe("ok");
    expect(okRoom.aufloesung?.vonFeld).toBe(0);
    expect(okRoom.aufloesung?.zielFeld).toBe(4);
    expect(okRoom.aufloesung?.schritte).toBe(4);
    expect(okRoom.aufloesung?.punkte).toBe(4);
    expect((okRoom.aufloesung?.endsAt ?? 0) - okRoom.aufloesung!.startedAt).toBe(ACTIVITY_AUFLOESUNG_MS);
    expect(okRoom.term?.id).toBe(room.term!.id);
    expect(publicActivity(okRoom, "tv", stop + 600).term?.term).toBe(room.term!.term);
    expect(okRoom.teams.find((team) => team.id === "t1")?.feld).toBe(4);
    expect(okRoom.teams.find((team) => team.id === "t1")?.score).toBe(4);

    const danach = advanceActivity(okRoom, okRoom.aufloesung!.endsAt);
    expect(danach.step).toBe("risiko");
    expect(danach.turnPlayerId).toBe(LUKAS.id);
    expect(danach.term).toBeNull();
    expect(publicActivity(danach, "tv", okRoom.aufloesung!.endsAt + 1).term).toBeNull();

    // Gegenstimme → 0 Punkte, kein Feldverlust.
    const { room: room2, now: now2 } = klassikKarte();
    let jury2 = errateActivity(room2, NICO.id, now2 + 4000, room2.term!.id);
    jury2 = voteActivityJury(jury2, LUKAS.id, "verstoss", now2 + 4500, room2.term!.id);
    expect(jury2.jury).toBeNull();
    expect(jury2.step).toBe("aufloesung");
    expect(jury2.aufloesung?.art).toBe("verstoss");
    expect(jury2.aufloesung?.punkte).toBe(0);
    expect(jury2.teams.find((team) => team.id === "t1")?.feld).toBe(0);
    expect(jury2.teams.find((team) => team.id === "t1")?.score).toBe(0);
    const nachVerstoss = advanceActivity(jury2, jury2.aufloesung!.endsAt);
    expect(nachVerstoss.turnPlayerId).toBe(LUKAS.id);
    expect(nachVerstoss.step).toBe("risiko");
  });

  it("TV-Override löst eine offene Jury auf; nur der Host darf das", () => {
    const { room, now } = klassikKarte();
    const jury = errateActivity(room, NICO.id, now + 1000, room.term!.id);
    expect(() => ueberschreibeJuryActivity(jury, NICO.id, "ok", now + 1100)).toThrow(/TV/);
    const ok = ueberschreibeJuryActivity(jury, TV.id, "ok", now + 1200);
    expect(ok.jury).toBeNull();
    expect(ok.step).toBe("aufloesung");
    expect(ok.aufloesung?.art).toBe("ok");
    expect(ok.teams.find((team) => team.id === "t1")?.feld).toBe(4);
    expect(() => ueberschreibeJuryActivity(ok, TV.id, "ok", now + 1300)).toThrow(/keine Jury/);
  });
});
