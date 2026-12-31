import { describe, expect, it } from "vitest";
import {
  ACTIVITY_AUFLOESUNG_MS,
  ACTIVITY_AUFLOESUNG_REDUZIERT_MS,
  ACTIVITY_JURY_MS,
  ACTIVITY_JURY_VERLAENGERUNG_MS,
  ACTIVITY_OFFEN_MS,
  activityBeginneZug,
  activityDueAt,
  addActivityGuest,
  advanceActivity,
  buzzActivity,
  buzzerWertungActivity,
  createActivityRoom,
  errateActivity,
  finishBoardCard,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityModus,
  setActivityReduziert,
  setActivityTeam,
  setActivityTeamCount,
  startBoardActivity,
  voteActivityJury,
  waehleRisiko,
  type ActivityRoom,
} from "./engine";
import {
  activityChorDauer,
  activityChorFeld,
  activityChorPhase,
  activityChorSchrittMs,
  activityChorWegMs,
} from "./brett-bewegung";

const T0 = 1_700_000_000_000;
const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const BEN = { id: "p:ben", name: "Ben", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const CLARA = { id: "p:clara", name: "Clara", guest: false };
const NOW = T0 + 5000;
const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return { ...room, players: room.players.map((player) => ({ ...player, lastSeenAt: at })) };
}

function zweiTeams(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  return room;
}

function dreiTeams(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = joinActivity(room, CLARA, T0);
  room = setActivityTeamCount(room, TV.id, 3, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityTeam(room, CLARA.id, "t3", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  room = setActivityFigur(room, CLARA.id, "feder", "licht", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  return room;
}

function teamFeld(room: ActivityRoom, teamId: string, feld: number): ActivityRoom {
  return {
    ...room,
    teams: room.teams.map((team) => (team.id === teamId ? { ...team, feld } : team)),
    players: room.players.map((player) =>
      player.teamId === teamId ? { ...player, feld } : player,
    ),
  };
}

/** Klassik mit drei Teams, Nico (t1) hat Risiko 4 gewählt. */
function karteDrei(): { room: ActivityRoom; now: number } {
  let room = startBoardActivity(dreiTeams(), TV.id, T0 + 1000, seeded());
  const now = NOW;
  room = frisch(waehleRisiko(room, NICO.id, 4, now, seeded()), now);
  expect(room.step).toBe("karte");
  return { room, now };
}

/** Offene Runde: Team 1 auf Doppel-Feld 5, Nico zeigt, 6 Punkte. */
function offeneKarte(base: ActivityRoom = dreiTeams()): ActivityRoom {
  let room = startBoardActivity(base, TV.id, T0 + 1000, seeded());
  room = teamFeld(room, "t1", 5);
  room = activityBeginneZug(room, NOW - 2000);
  expect(room.step).toBe("offen");
  room = advanceActivity(room, NOW - 2000 + ACTIVITY_OFFEN_MS);
  expect(room.step).toBe("karte");
  expect(room.offeneRunde).toBe(true);
  return frisch(room, NOW);
}

describe("Activity Schritt 4: Mehrheits-Jury", () => {
  it("Gleichstand ist OK, 0 Stimmen sind OK, fehlende Stimmen sind Enthaltung", () => {
    // Gleichstand 1:1 → OK, Risiko 4 bringt 4 Felder/Punkte.
    const a = karteDrei();
    const juryA = errateActivity(a.room, NICO.id, a.now + 100, a.room.term!.id);
    expect(juryA.jury?.eligible).toEqual([LUKAS.id, CLARA.id]);
    let stimmen = voteActivityJury(juryA, LUKAS.id, "ok", a.now + 500, a.room.term!.id);
    expect(stimmen.jury).not.toBeNull();
    stimmen = voteActivityJury(stimmen, CLARA.id, "verstoss", a.now + 700, a.room.term!.id);
    expect(stimmen.jury).toBeNull();
    expect(stimmen.aufloesung?.art).toBe("ok");
    expect(stimmen.aufloesung?.punkte).toBe(4);
    expect(stimmen.teams.find((team) => team.id === "t1")?.feld).toBe(4);

    // 0 Stimmen: Timeout nach 6 s → OK (Enthaltung aller).
    const b = karteDrei();
    const juryB = errateActivity(b.room, NICO.id, b.now + 100, b.room.term!.id);
    expect(juryB.jury?.endsAt).toBe(b.now + 100 + ACTIVITY_JURY_MS);
    expect(advanceActivity(juryB, juryB.jury!.endsAt - 1).jury).not.toBeNull();
    const ohne = advanceActivity(juryB, juryB.jury!.endsAt);
    expect(ohne.jury).toBeNull();
    expect(ohne.aufloesung?.art).toBe("ok");
    expect(ohne.aufloesung?.punkte).toBe(4);

    // 1 Gegenstimme, 1 Enthaltung → Verstoß (nur abgegebene Stimmen zählen).
    const c = karteDrei();
    const juryC = errateActivity(c.room, NICO.id, c.now + 100, c.room.term!.id);
    const halb = voteActivityJury(juryC, LUKAS.id, "verstoss", c.now + 500, c.room.term!.id);
    expect(halb.jury).not.toBeNull();
    const gegen = advanceActivity(halb, halb.jury!.endsAt);
    expect(gegen.aufloesung?.art).toBe("verstoss");
    expect(gegen.aufloesung?.punkte).toBe(0);
    expect(gegen.teams.find((team) => team.id === "t1")?.feld).toBe(0);
  });

  it("ein später Verstoß in den letzten 2 s verlängert einmalig um 2 s", () => {
    const { room, now } = karteDrei();
    const start = now + 100;
    const jury = errateActivity(room, NICO.id, start, room.term!.id);
    const spaet = start + ACTIVITY_JURY_MS - 1500;
    const verlaengert = voteActivityJury(jury, CLARA.id, "verstoss", spaet, room.term!.id);
    expect(verlaengert.jury?.verlaengert).toBe(true);
    expect(verlaengert.jury?.endsAt).toBe(start + ACTIVITY_JURY_MS + ACTIVITY_JURY_VERLAENGERUNG_MS);
    expect(activityDueAt(verlaengert)).toBe(verlaengert.jury?.endsAt);
    // Zweite Stimme innerhalb der verlängerten Zeit; kein zweites +2 s.
    const ok = voteActivityJury(
      verlaengert,
      LUKAS.id,
      "ok",
      start + ACTIVITY_JURY_MS - 300,
      room.term!.id,
    );
    expect(ok.jury).toBeNull();
    expect(ok.aufloesung?.art).toBe("ok");

    // Ein früher Verstoß (mehr als 2 s vor Schluss) verlängert nicht.
    const frueh = voteActivityJury(jury, CLARA.id, "verstoss", start + 1000, room.term!.id);
    expect(frueh.jury?.verlaengert).toBe(false);
    expect(frueh.jury?.endsAt).toBe(start + ACTIVITY_JURY_MS);
  });

  it("Quorum ohne Handy: nur gegnerische aktive Handys zählen, Teams ohne Handy blockieren nicht", () => {
    let room = createActivityRoom(TV, "4444", T0);
    room = { ...room, players: [], hostId: TV.id, hold: true };
    room = joinActivity(room, NICO, T0);
    room = joinActivity(room, BEN, T0);
    room = joinActivity(room, LUKAS, T0);
    room = setActivityTeamCount(room, TV.id, 3, T0);
    room = setActivityTeam(room, NICO.id, "t1", T0);
    room = setActivityTeam(room, BEN.id, "t1", T0);
    room = setActivityTeam(room, LUKAS.id, "t2", T0);
    room = addActivityGuest(room, TV.id, "Gast", "t3", T0);
    room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
    room = setActivityFigur(room, BEN.id, "kiesel", "rost", T0);
    room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
    room = setActivityModus(room, TV.id, "klassik", T0);
    room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
    room = frisch(waehleRisiko(room, NICO.id, 4, NOW, seeded()), NOW);
    const jury = errateActivity(room, NICO.id, NOW + 100, room.term!.id);
    // Team 3 hat kein Handy, Team 1 ist das eigene Team: nur Lukas ist stimmberechtigt.
    expect(jury.jury?.eligible).toEqual([LUKAS.id]);
    expect(publicActivity(jury, "tv", NOW + 200).term?.term).toBe(room.term!.term);
    expect(publicActivity(jury, "play", NOW + 200, LUKAS.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(jury, "play", NOW + 200, BEN.id).term).toBeNull();
    expect(publicActivity(jury, "play", NOW + 200, BEN.id).jury?.canVote).toBe(false);
    expect(() => voteActivityJury(jury, BEN.id, "ok", NOW + 300)).toThrow();
    // Lukas stimmt zu → sofort aufgelöst, ohne auf das Team ohne Handy zu warten.
    const ok = voteActivityJury(jury, LUKAS.id, "ok", NOW + 400, room.term!.id);
    expect(ok.jury).toBeNull();
    expect(ok.aufloesung?.art).toBe("ok");
    expect(ok.aufloesung?.punkte).toBe(4);
  });

  it("1v1: die andere Person stimmt ab; der Darsteller nicht", () => {
    let room = startBoardActivity(zweiTeams(), TV.id, T0 + 1000, seeded());
    room = frisch(waehleRisiko(room, NICO.id, 5, NOW, seeded()), NOW);
    const jury = errateActivity(room, NICO.id, NOW + 100, room.term!.id);
    expect(jury.jury?.eligible).toEqual([LUKAS.id]);
    expect(() => voteActivityJury(jury, NICO.id, "ok", NOW + 200)).toThrow();
    const ok = voteActivityJury(jury, LUKAS.id, "ok", NOW + 300, room.term!.id);
    expect(ok.aufloesung?.punkte).toBe(5);
    expect(ok.teams.find((team) => team.id === "t1")?.feld).toBe(5);
  });
});

describe("Activity Schritt 4: Reveal-Matrix und Klassik-Ende", () => {
  it("Offene Runde: strikter Spoiler-Schutz bis zum echten Zugende, dann Enthüllung für alle", () => {
    const room = offeneKarte();
    const wort = room.term!.term;
    expect(publicActivity(room, "tv", NOW).term).toBeNull();
    expect(JSON.stringify(publicActivity(room, "tv", NOW))).not.toContain(wort);
    expect(publicActivity(room, "play", NOW, LUKAS.id).term).toBeNull();
    expect(publicActivity(room, "play", NOW, CLARA.id).term).toBeNull();
    expect(publicActivity(room, "play", NOW, NICO.id).term?.term).toBe(wort);

    // Falsch von Lukas: Clara ist noch übrig, also bleibt die Runde offen und verdeckt.
    let offen = buzzActivity(room, LUKAS.id, NOW + 100);
    offen = buzzerWertungActivity(offen, TV.id, "falsch", NOW + 200);
    expect(offen.step).toBe("karte");
    expect(offen.offeneRunde).toBe(true);
    expect(publicActivity(offen, "tv", NOW + 250).term).toBeNull();
    expect(publicActivity(offen, "play", NOW + 250, CLARA.id).term).toBeNull();
    expect(JSON.stringify(publicActivity(offen, "tv", NOW + 250))).not.toContain(wort);

    // Clara buzzert, Falsch: alle gesperrt → echtes Zugende, Auflösung enthüllt den Begriff.
    let ende = buzzActivity(offen, CLARA.id, NOW + 300);
    ende = buzzerWertungActivity(ende, TV.id, "falsch", NOW + 400);
    expect(ende.step).toBe("aufloesung");
    expect(ende.aufloesung?.outcome).toBe("falsch");
    expect(publicActivity(ende, "tv", NOW + 450).term?.term).toBe(wort);
    expect(publicActivity(ende, "play", NOW + 450, LUKAS.id).term?.term).toBe(wort);
    expect(publicActivity(ende, "play", NOW + 450, CLARA.id).term?.term).toBe(wort);
    expect(publicActivity(ende, "play", NOW + 450, NICO.id).term?.term).toBe(wort);
  });

  it("Klassik 0:00 beendet ohne Jury mit 0 Punkten und enthüllt den Begriff in der Auflösung", () => {
    let room = startBoardActivity(zweiTeams(), TV.id, T0 + 1000, seeded());
    room = waehleRisiko(room, NICO.id, 5, NOW, seeded());
    const due = room.turnEndsAt!;
    const wort = room.term!.term;
    const vorbei = advanceActivity(frisch(room, due), due);
    expect(vorbei.jury).toBeNull();
    expect(vorbei.step).toBe("aufloesung");
    expect(vorbei.aufloesung?.art).toBe("verstoss");
    expect(vorbei.aufloesung?.outcome).toBe("zeit");
    expect(vorbei.aufloesung?.punkte).toBe(0);
    expect(vorbei.aufloesung?.schritte).toBe(0);
    expect(vorbei.aufloesung?.gold).toBe(false);
    expect(vorbei.teams.find((team) => team.id === "t1")?.feld).toBe(0);
    expect(vorbei.teams.find((team) => team.id === "t1")?.score).toBe(0);
    expect(activityDueAt(vorbei)).toBe(vorbei.aufloesung?.endsAt);
    expect(publicActivity(vorbei, "tv", due + 10).term?.term).toBe(wort);
    expect(publicActivity(vorbei, "play", due + 10, LUKAS.id).term?.term).toBe(wort);
    expect(publicActivity(vorbei, "play", due + 10, NICO.id).term?.term).toBe(wort);
    const danach = advanceActivity(vorbei, vorbei.aufloesung!.endsAt);
    expect(danach.phase).toBe("spiel");
    expect(danach.turnPlayerId).toBe(LUKAS.id);
    expect(danach.step).toBe("risiko");
    expect(danach.term).toBeNull();
    expect(publicActivity(danach, "tv", vorbei.aufloesung!.endsAt + 10).term).toBeNull();
  });

  it("Fertig auf der Klassik-Karte bleibt: 0 Punkte ohne Jury, ohne Bestätigung", () => {
    let room = startBoardActivity(zweiTeams(), TV.id, T0 + 1000, seeded());
    room = waehleRisiko(room, NICO.id, 3, NOW, seeded());
    const fertig = finishBoardCard(room, NICO.id, NOW + 500);
    expect(fertig.jury).toBeNull();
    expect(fertig.step).toBe("aufloesung");
    expect(fertig.aufloesung?.outcome).toBe("fertig");
    expect(fertig.aufloesung?.punkte).toBe(0);
    expect((fertig.aufloesung?.endsAt ?? 0) - fertig.aufloesung!.startedAt).toBe(ACTIVITY_AUFLOESUNG_MS);
    expect(fertig.teams.find((team) => team.id === "t1")?.feld).toBe(0);
    expect(() => finishBoardCard(fertig, NICO.id, NOW + 600)).toThrow();
    const danach = advanceActivity(fertig, fertig.aufloesung!.endsAt);
    expect(danach.turnPlayerId).toBe(LUKAS.id);
  });
});

describe("Activity Schritt 4: Auflösung und Choreografie", () => {
  it("6-Felder-Ziel-Einlauf: 1680 ms Weg, 2350 ms Choreo, 2,4 s Serverphase, doppelklickfest", () => {
    expect(activityChorSchrittMs(1)).toBe(340);
    expect(activityChorSchrittMs(4)).toBe(340);
    expect(activityChorSchrittMs(5)).toBe(280);
    expect(activityChorSchrittMs(6)).toBe(280);
    expect(activityChorWegMs(6)).toBe(1680);
    expect(activityChorDauer(6)).toBe(2350);
    expect(activityChorPhase(0, 6)).toBe("hitstop");
    expect(activityChorPhase(250, 6)).toBe("antizipation");
    expect(activityChorPhase(430, 6)).toBe("laufen");
    expect(activityChorPhase(430 + 1680, 6)).toBe("ziel");
    expect(activityChorPhase(430 + 1680 + 240, 6)).toBe("pose");
    expect(activityChorFeld(0, 26, 31, 6)).toBe(26);
    expect(activityChorFeld(430 + 280 * 3, 26, 31, 6)).toBe(29);
    expect(activityChorFeld(430 + 1680, 26, 31, 6)).toBe(31);
    expect(activityChorFeld(430 + 300, 26, 31, 6, { reduziert: true })).toBe(31);

    let lobby = zweiTeams();
    lobby = setActivityModus(lobby, TV.id, "klassik", T0);
    let room = startBoardActivity(lobby, TV.id, T0 + 1000, seeded());
    room = teamFeld(room, "t1", 5);
    room = teamFeld(room, "t2", 26);
    room = frisch(room, NOW);
    room = activityBeginneZug(room, NOW - 2000);
    room = advanceActivity(room, NOW - 2000 + ACTIVITY_OFFEN_MS);
    expect(room.offeneRunde).toBe(true);
    room = buzzActivity(room, LUKAS.id, NOW);
    const start = NOW + 500;
    const ziel = buzzerWertungActivity(room, TV.id, "richtig", start);
    expect(ziel.step).toBe("aufloesung");
    expect(ziel.aufloesung?.naechster).toBe("ergebnis");
    expect(ziel.aufloesung?.sieg).toBe(true);
    expect(ziel.aufloesung?.schritte).toBe(6);
    expect(ziel.aufloesung?.vonFeld).toBe(26);
    expect(ziel.aufloesung?.zielFeld).toBe(31);
    expect(ziel.aufloesung?.gold).toBe(true);
    expect(ziel.aufloesung?.startedAt).toBe(start);
    expect(ziel.aufloesung?.endsAt).toBe(start + ACTIVITY_AUFLOESUNG_MS);
    expect(activityDueAt(ziel)).toBe(start + ACTIVITY_AUFLOESUNG_MS);
    expect(ziel.phase).toBe("spiel");
    expect(ziel.winnerPlayerId).toBeNull();
    expect(ziel.teams.find((team) => team.id === "t2")?.feld).toBe(31);

    // Reconnect/Doppelklick: Zustand bleibt lesbar, weitere Eingaben sind gesperrt.
    const tv = publicActivity(ziel, "tv", start + 1000);
    expect(tv.brettAufloesung?.startedAt).toBe(start);
    expect(tv.brettAufloesung?.endsAt).toBe(start + ACTIVITY_AUFLOESUNG_MS);
    expect(tv.brettAufloesung?.term.term).toBe(ziel.term!.term);
    expect(tv.step).toBe("aufloesung");
    expect(tv.term?.term).toBe(ziel.term!.term);
    expect(() => buzzActivity(ziel, CLARA.id, start + 100)).toThrow();
    expect(() => finishBoardCard(ziel, NICO.id, start + 100)).toThrow();
    expect(() => errateActivity(ziel, NICO.id, start + 100)).toThrow();
    expect(advanceActivity(ziel, start + ACTIVITY_AUFLOESUNG_MS - 1)).toBe(ziel);
    const ergebnis = advanceActivity(ziel, start + ACTIVITY_AUFLOESUNG_MS);
    expect(ergebnis.phase).toBe("ergebnis");
    expect(ergebnis.winnerPlayerId).toBe(LUKAS.id);
    expect(ergebnis.step).toBeNull();
  });

  it("prefers-reduced-motion verkürzt die Auflösungsphase auf 1,2 s; nur der TV stellt sie um", () => {
    let room = startBoardActivity(zweiTeams(), TV.id, T0 + 1000, seeded());
    room = waehleRisiko(room, NICO.id, 3, NOW, seeded());
    expect(() => setActivityReduziert(room, NICO.id, true, NOW)).toThrow();
    room = setActivityReduziert(room, TV.id, true, NOW);
    expect(publicActivity(room, "tv", NOW).reduziert).toBe(true);
    const ende = finishBoardCard(room, NICO.id, NOW + 500);
    expect((ende.aufloesung?.endsAt ?? 0) - ende.aufloesung!.startedAt).toBe(
      ACTIVITY_AUFLOESUNG_REDUZIERT_MS,
    );
    const danach = advanceActivity(ende, NOW + 500 + ACTIVITY_AUFLOESUNG_REDUZIERT_MS - 1);
    expect(danach.step).toBe("aufloesung");
    const weiter = advanceActivity(ende, NOW + 500 + ACTIVITY_AUFLOESUNG_REDUZIERT_MS);
    expect(weiter.turnPlayerId).toBe(LUKAS.id);
  });
});
