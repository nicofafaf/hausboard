import { describe, expect, it } from "vitest";
import {
  ACTIVITY_FIELD_HOLD_MS,
  ACTIVITY_MOVE_STEP_MS,
} from "./brett-bewegung";
import {
  ACTIVITY_EVENT_HOLD_MS,
  activityDueAt,
  advanceActivity,
  createActivityRoom,
  errateActivity,
  finishBoardCard,
  joinActivity,
  publicActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityTurnMs,
  startBoardActivity,
  voteActivityJury,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function pairStarted(): ActivityRoom {
  return startBoardActivity(lobbyPair(), TV.id, T0 + 1000);
}

function lobbyPair(): ActivityRoom {
  let room = createActivityRoom(TV, "4321", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "feder", "licht", T0);
  return room;
}

const die = (wert: number) => () => (wert - 0.5) / 6;

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return {
    ...room,
    players: room.players.map((player) => ({ ...player, lastSeenAt: at })),
  };
}

function setFeld(room: ActivityRoom, playerId: string, feld: number, punkte?: number): ActivityRoom {
  const teamId = room.players.find((player) => player.id === playerId)?.teamId ?? "t1";
  return {
    ...room,
    teams: room.teams.map((team) =>
      team.id === teamId ? { ...team, feld, score: punkte === undefined ? team.score : punkte } : team,
    ),
    players: room.players.map((player) =>
      player.id === playerId
        ? { ...player, feld, punkte: punkte === undefined ? player.punkte : punkte }
        : player,
    ),
  };
}

/** Würfelt und lässt die Figur bis zur Ruhe auf dem Feld stehen (Schritt feld). */
function land(
  room: ActivityRoom,
  now: number,
  wert: number,
): { room: ActivityRoom; now: number } {
  const playerId = room.turnPlayerId!;
  let next = rollBoardActivity(room, playerId, now, die(wert));
  next = advanceActivity(next, next.move!.endsAt);
  expect(next.step).toBe("feld");
  return { room: next, now: next.nextAt! };
}

function toCard(room: ActivityRoom, now: number, wert = 1): { room: ActivityRoom; now: number } {
  const landed = land(room, now, wert);
  const karte = advanceActivity(landed.room, landed.now);
  expect(karte.step).toBe("karte");
  return { room: karte, now: landed.now };
}

describe("Activity: Karte am Handy (Baustein 5)", () => {
  it("öffnet nach dem Lauf die Karte nur für die Person am Zug; TV und andere Handys sehen den Begriff nie", () => {
    const now = T0 + 5000;
    const { room, now: cardAt } = toCard(pairStarted(), now, 1);
    expect(room.turnPlayerId).toBe(NICO.id);
    expect(room.term?.category).toBe("zeichnen");
    expect(room.termPunkte).toBe(1);
    expect(room.presenterId).toBe(NICO.id);
    expect(room.turnEndsAt).toBe(cardAt + room.turnMs);
    expect(room.turnMs).toBe(60_000);
    expect(activityDueAt(room)).toBe(room.turnEndsAt);

    const tv = publicActivity(room, "tv", cardAt);
    expect(tv.term).toBeNull();
    expect(tv.termShownAt).toBeNull();
    expect(tv.category).toBe("zeichnen");
    expect(tv.feldart).toBe("zeichnen");
    expect(tv.termPunkte).toBe(1);
    expect(tv.endsAt).toBe(room.turnEndsAt);
    expect(JSON.stringify(tv)).not.toContain(JSON.stringify(room.term!.term));

    const nico = publicActivity(room, "play", cardAt, NICO.id);
    expect(nico.term).toEqual(room.term);
    expect(nico.me?.isPresenter).toBe(true);
    expect(nico.me?.isTurn).toBe(true);
    expect(nico.endsAt).toBe(room.turnEndsAt);

    const lukas = publicActivity(room, "play", cardAt, LUKAS.id);
    expect(lukas.term).toBeNull();
    expect(lukas.termShownAt).toBeNull();
    expect(lukas.me?.isTurn).toBe(false);
  });

  it("nimmt die Kartenzeit aus der Lobby (45 s) und bleibt sonst bei 60 s Vorgabe", () => {
    const lobby = setActivityTurnMs(lobbyPair(), TV.id, 45, T0);
    expect(lobby.turnMs).toBe(45_000);
    const started = startBoardActivity(lobby, TV.id, T0 + 1000);
    const { room, now: cardAt } = toCard(started, T0 + 5000, 1);
    expect(room.turnMs).toBe(45_000);
    expect(room.turnEndsAt).toBe(cardAt + 45_000);
    expect(publicActivity(room, "tv", cardAt).endsAt).toBe(cardAt + 45_000);

    const standard = toCard(pairStarted(), T0 + 5000, 1).room;
    expect(standard.turnMs).toBe(60_000);
    expect(standard.turnEndsAt).not.toBeNull();
  });

  it("läuft der Timer ab, öffnet die Jury; OK gibt einen Punkt und danach ist Lukas dran", () => {
    const { room, now: cardAt } = toCard(pairStarted(), T0 + 5000, 1);
    const due = room.turnEndsAt!;
    expect(advanceActivity(room, due - 1).step).toBe("karte");
    const jury = advanceActivity(frisch(room, due), due);
    expect(jury.step).toBe("karte");
    expect(jury.jury?.cause).toBe("zeit");
    expect(jury.turnEndsAt).toBe(due);
    // Normale Jury: Begriff sofort für TV und Jury-Handys sichtbar.
    expect(publicActivity(jury, "tv", due).term?.term).toBe(room.term!.term);
    expect(publicActivity(jury, "play", due, NICO.id).jury?.canVote).toBe(false);
    expect(publicActivity(jury, "play", due, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(jury, "play", due, LUKAS.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(jury, "play", due, LUKAS.id).jury?.canVote).toBe(true);
    // Lukas ist der einzige Stimmberechtigte und stimmt zu: die Jury wertet selbst aus.
    const aufgeloest = voteActivityJury(jury, LUKAS.id, "ok", due + 100);
    expect(aufgeloest.jury).toBeNull();
    expect(aufgeloest.step).toBe("aufloesung");
    expect(activityDueAt(aufgeloest)).toBe(aufgeloest.aufloesung!.endsAt);
    expect(publicActivity(aufgeloest, "play", due + 150, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(aufgeloest, "tv", due + 150).term?.term).toBe(room.term!.term);
    const danach = advanceActivity(aufgeloest, aufgeloest.aufloesung!.endsAt);
    expect(activityDueAt(danach)).toBeNull();
    expect(publicActivity(danach, "play", due + 150, NICO.id).term).toBeNull();
    expect(publicActivity(danach, "tv", due + 150).term).toBeNull();
    expect(danach.phase).toBe("spiel");
    expect(danach.step).toBe("wurf");
    expect(danach.turnPlayerId).toBe(LUKAS.id);
    expect(danach.turnIndex).toBe(1);
    expect(danach.die).toBeNull();
    expect(danach.term).toBeNull();
    const nico = danach.players.find((player) => player.id === NICO.id)!;
    const lukas = danach.players.find((player) => player.id === LUKAS.id)!;
    expect(nico.punkte).toBe(1);
    expect(nico.feld).toBe(1);
    expect(lukas.punkte).toBe(0);
    expect(lukas.feld).toBe(0);

    const tv = publicActivity(danach, "tv", due + 120);
    expect(tv.players.find((player) => player.id === NICO.id)?.punkte).toBe(1);
    expect(tv.players.find((player) => player.id === NICO.id)?.feld).toBe(1);
    expect(tv.turnPlayerId).toBe(LUKAS.id);
    expect(tv.nextPlayerId).toBe(NICO.id);
    expect(publicActivity(danach, "play", due + 120, LUKAS.id).me?.isTurn).toBe(true);
  });

  it("Fertig beendet die Karte vor Ablauf; Weiter gibt keinen Punkt; nur die Person am Zug beendet", () => {
    const { room, now: cardAt } = toCard(pairStarted(), T0 + 5000, 1);
    expect(() => finishBoardCard(room, LUKAS.id, cardAt + 500)).toThrow(/Person am Zug/);
    expect(() => finishBoardCard(room, TV.id, cardAt + 500)).toThrow(/Person am Zug/);
    const wertung = finishBoardCard(room, NICO.id, cardAt + 1000);
    expect(wertung.step).toBe("aufloesung");
    expect(wertung.jury).toBeNull();
    expect(wertung.aufloesung?.outcome).toBe("fertig");
    expect(wertung.aufloesung?.punkte).toBe(0);
    expect(wertung.turnEndsAt).toBeNull();
    expect(activityDueAt(wertung)).toBe(wertung.aufloesung!.endsAt);
    // Fertig heißt 0 Punkte ohne Jury; die Auflösung zeigt den Begriff.
    expect(publicActivity(wertung, "play", cardAt + 1001, NICO.id).term?.term).toBe(room.term!.term);
    expect(publicActivity(wertung, "tv", cardAt + 1001).term?.term).toBe(room.term!.term);
    expect(() => finishBoardCard(wertung, NICO.id, cardAt + 1100)).toThrow();
    expect(() => finishBoardCard(room, NICO.id, cardAt + 1100)).not.toThrow();

    const danach = advanceActivity(wertung, wertung.aufloesung!.endsAt);
    expect(danach.turnPlayerId).toBe(LUKAS.id);
    expect(danach.players.find((player) => player.id === NICO.id)?.punkte).toBe(0);
    expect(danach.players.find((player) => player.id === NICO.id)?.feld).toBe(1);
    expect(danach.step).toBe("wurf");
  });

  it("Doppel zieht eine beliebige Kategorie und Richtig bringt 2 Punkte", () => {
    const { room, now: cardAt } = toCard(pairStarted(), T0 + 5000, 5);
    expect(room.term?.category).toBeTruthy();
    expect(["zeichnen", "pantomime", "beschreiben"]).toContain(room.term?.category);
    expect(room.termPunkte).toBe(2);
    const tv = publicActivity(room, "tv", cardAt);
    expect(tv.termPunkte).toBe(2);
    expect(tv.term).toBeNull();
    expect(tv.category).toBe(room.term?.category);

    // Richtig läuft über die Jury: Lukas stimmt zu, dann Auflösung.
    const jury = errateActivity(room, NICO.id, cardAt + 1000, room.term!.id);
    const aufgeloest = voteActivityJury(jury, LUKAS.id, "ok", cardAt + 1100, room.term!.id);
    expect(aufgeloest.aufloesung?.art).toBe("ok");
    const danach = advanceActivity(aufgeloest, aufgeloest.aufloesung!.endsAt);
    expect(danach.players.find((player) => player.id === NICO.id)?.punkte).toBe(2);
    expect(danach.players.find((player) => player.id === NICO.id)?.feld).toBe(5);
    expect(danach.turnPlayerId).toBe(LUKAS.id);
  });

  it("zieht jeden Begriff nur einmal aus dem Deck", () => {
    const now = T0 + 5000;
    const erste = toCard(pairStarted(), now, 1).room;
    expect(erste.term?.category).toBe("zeichnen");
    const wertung = finishBoardCard(erste, NICO.id, erste.turnEndsAt! + 100);
    const nachNico = advanceActivity(wertung, wertung.aufloesung!.endsAt);
    expect(nachNico.turnPlayerId).toBe(LUKAS.id);
    const zweite = toCard(nachNico, wertung.aufloesung!.endsAt + 1000, 1).room;
    expect(zweite.turnPlayerId).toBe(LUKAS.id);
    expect(zweite.term?.category).toBe("zeichnen");
    expect(zweite.term?.id).not.toBe(erste.term?.id);
    expect(zweite.deckIndex).toBe(2);
  });

  it("Ereignis 15: Nochmal würfeln lässt dieselbe Person erneut würfeln", () => {
    const now = T0 + 5000;
    const vorbereitet = setFeld(pairStarted(), NICO.id, 14);
    const landed = land(vorbereitet, now, 1);
    const ereignis = advanceActivity(landed.room, landed.now);
    expect(ereignis.step).toBe("ereignis");
    expect(ereignis.event).toEqual({
      art: "ereignis",
      text: "Ereignis: Nochmal würfeln.",
      action: "nochmal",
    });
    expect(ereignis.teams.find((team) => team.id === "t1")?.feld).toBe(15);
    expect(activityDueAt(ereignis)).toBe(landed.now + ACTIVITY_EVENT_HOLD_MS);
    const tv = publicActivity(ereignis, "tv", landed.now + 100);
    expect(tv.event?.text).toBe("Ereignis: Nochmal würfeln.");
    expect(tv.feldart).toBe("ereignis");
    expect(tv.term).toBeNull();

    const weiter = advanceActivity(ereignis, landed.now + ACTIVITY_EVENT_HOLD_MS);
    expect(weiter.step).toBe("wurf");
    expect(weiter.turnPlayerId).toBe(NICO.id);
    expect(weiter.turnIndex).toBe(0);
    expect(weiter.event).toBeNull();
    expect(weiter.die).toBeNull();
    expect(weiter.teams.find((team) => team.id === "t1")?.feld).toBe(15);
  });

  it("Bonus 3: ein Feld vor, danach ist die nächste Person dran", () => {
    const prepared = setFeld(pairStarted(), NICO.id, 2);
    const landed = land(prepared, T0 + 5000, 1);
    const bonus = advanceActivity(landed.room, landed.now);
    expect(bonus.step).toBe("ereignis");
    expect(bonus.teams.find((team) => team.id === "t1")?.feld).toBe(4);
    expect(bonus.event?.text).toBe("Bonus: Ein Feld vor.");
    expect(bonus.event?.action).toBe("weiter");
    const weiter = advanceActivity(bonus, landed.now + ACTIVITY_EVENT_HOLD_MS);
    expect(weiter.teams.find((team) => team.id === "t1")?.feld).toBe(4);
    expect(weiter.turnPlayerId).toBe(LUKAS.id);
    expect(weiter.step).toBe("wurf");
  });

  it("Bonus 21: ein Punkt dazu; Pech 9: ein Feld zurück; Pech 27: ein Punkt ab", () => {
    const bonus = setFeld(pairStarted(), NICO.id, 20);
    const bonusLanded = land(bonus, T0 + 5000, 1);
    const bonusEvent = advanceActivity(bonusLanded.room, bonusLanded.now);
    expect(bonusEvent.step).toBe("ereignis");
    expect(bonusEvent.event?.text).toBe("Bonus: Ein Punkt dazu.");
    expect(bonusEvent.teams.find((team) => team.id === "t1")?.score).toBe(1);
    const nachBonus = advanceActivity(bonusEvent, bonusLanded.now + ACTIVITY_EVENT_HOLD_MS);
    expect(nachBonus.teams.find((team) => team.id === "t1")?.score).toBe(1);
    expect(nachBonus.teams.find((team) => team.id === "t1")?.feld).toBe(21);
    expect(nachBonus.turnPlayerId).toBe(LUKAS.id);

    const pechZurueck = setFeld(pairStarted(), NICO.id, 8);
    const pechLanded = land(pechZurueck, T0 + 5000, 1);
    const pechEvent = advanceActivity(pechLanded.room, pechLanded.now);
    expect(pechEvent.step).toBe("ereignis");
    expect(pechEvent.event?.text).toBe("Pech: Ein Feld zurück.");
    expect(pechEvent.teams.find((team) => team.id === "t1")?.feld).toBe(8);
    const nachPech = advanceActivity(pechEvent, pechLanded.now + ACTIVITY_EVENT_HOLD_MS);
    expect(nachPech.teams.find((team) => team.id === "t1")?.feld).toBe(8);
    expect(nachPech.turnPlayerId).toBe(LUKAS.id);

    const pechPunkt = setFeld(pairStarted(), NICO.id, 26, 1);
    const punktLanded = land(pechPunkt, T0 + 5000, 1);
    const punktEvent = advanceActivity(punktLanded.room, punktLanded.now);
    expect(punktEvent.step).toBe("ereignis");
    expect(punktEvent.event?.text).toBe("Pech: Ein Punkt ab.");
    expect(punktEvent.teams.find((team) => team.id === "t1")?.score).toBe(0);
    const nachPunkt = advanceActivity(punktEvent, punktLanded.now + ACTIVITY_EVENT_HOLD_MS);
    expect(nachPunkt.teams.find((team) => team.id === "t1")?.score).toBe(0);
    expect(nachPunkt.teams.find((team) => team.id === "t1")?.feld).toBe(27);
    expect(nachPunkt.turnPlayerId).toBe(LUKAS.id);
  });

  it("das Ziel beendet die Partie sofort: keine Karte, kein Ereignis, kein Umlauf auf Start", () => {
    const ziel = setFeld(pairStarted(), NICO.id, 30);
    let now = T0 + 5000;
    let room = rollBoardActivity(ziel, NICO.id, now, die(5));
    expect(room.move).toMatchObject({ from: 30, to: 31, die: 5 });
    expect(room.move!.endsAt).toBe(now + ACTIVITY_MOVE_STEP_MS);
    now = room.move!.endsAt;
    room = advanceActivity(room, now);
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.step).toBeNull();
    expect(room.turnPlayerId).toBeNull();
    expect(room.winnerPlayerId).toBe(NICO.id);
    expect(room.winnerIds).toEqual([NICO.id]);
    expect(room.term).toBeNull();
    expect(room.event).toBeNull();
    expect(room.players.find((player) => player.id === NICO.id)?.feld).toBe(31);
    expect(room.players.find((player) => player.id === LUKAS.id)?.feld).toBe(0);
    expect(activityDueAt(room)).toBeNull();
  });

  it("der Serverplant die Karte samt Ablaufzeit über activityDueAt", () => {
    const { room, now: cardAt } = toCard(pairStarted(), T0 + 5000, 1);
    expect(activityDueAt(room)).toBe(cardAt + 60_000);
    const wertung = finishBoardCard(room, NICO.id, cardAt + 500);
    expect(activityDueAt(wertung)).toBe(wertung.aufloesung!.endsAt);
    expect(advanceActivity(room, cardAt + 60_000 - 1).step).toBe("karte");
    const jury = advanceActivity(frisch(room, cardAt + 60_000), cardAt + 60_000);
    expect(jury.step).toBe("karte");
    expect(jury.jury?.cause).toBe("zeit");
    expect(activityDueAt(jury)).toBe(jury.jury!.endsAt);
    expect(ACTIVITY_MOVE_STEP_MS).toBeGreaterThan(0);
    expect(ACTIVITY_FIELD_HOLD_MS).toBeGreaterThan(0);
  });
});

describe("Kategorie-Kartenrücken und öffentliche Themenkategorie", () => {
  it("gibt das Thema an TV und Handy weiter, aber nie den Begriff an den TV", () => {
    const { room } = toCard(pairStarted(), T0 + 5000, 1);
    expect(room.term?.thema).toBeTruthy();
    const tv = publicActivity(room, "tv", T0 + 5100);
    expect(tv.term).toBeNull();
    expect(tv.thema).toBe(room.term?.thema);
    expect(JSON.stringify(tv)).not.toContain(room.term!.term);
    const handy = publicActivity(room, "play", T0 + 5100, LUKAS.id);
    expect(handy.thema).toBe(room.term?.thema);
    expect(handy.term).toBeNull();
  });
});
