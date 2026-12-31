import { describe, expect, it } from "vitest";
import {
  ACTIVITY_AUTOSTART_MS,
  ACTIVITY_BREAK_MS,
  ACTIVITY_DEFAULT_TEAMS,
  ACTIVITY_TURN_MS,
  activityCanStart,
  addActivityTeam,
  advanceActivity,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  isActivityExpired,
  joinActivity,
  nextActivityTurn,
  publicActivity,
  renameActivityTeam,
  resetActivity,
  setActivityFigur,
  setActivityRounds,
  setActivityTeam,
  startActivity,
} from "./engine";
import { activityDeck, type ActivityTerm } from "./pool";

const HOST = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function fixedTerms(count = 24): ActivityTerm[] {
  const cats = ["zeichnen", "pantomime", "beschreiben"] as const;
  const terms: ActivityTerm[] = [];
  for (let index = 0; index < count; index += 1) {
    terms.push({
      id: `x-${index}`,
      term: `Begriff${String.fromCharCode(65 + index)}`,
      category: cats[index % cats.length]!,
      difficulty: index % 2 === 0 ? "leicht" : "schwer",
    });
  }
  return terms;
}

const TERMS = fixedTerms();
const seeded = (seed = 7) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/** Raum mit zwei Spielerinnen in zwei Teams, Partie gestartet. */
function startedRoom(rounds = 2) {
  let room = createActivityRoom(HOST, "1234", T0);
  room = joinActivity(room, SELINA, T0);
  room = setActivityTeam(room, SELINA.id, "t2", T0);
  if (rounds !== 2) room = setActivityRounds(room, HOST.id, rounds, T0);
  room = setActivityFigur(room, HOST.id, "funke", "messing", T0);
  room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
  return startActivity(room, HOST.id, T0 + 1000, seeded(), TERMS);
}

describe("Activity: Lobby und Teams", () => {
  it("startet mit zwei Salon-Teams und der Gastgeber-Person in Team 1", () => {
    const room = createActivityRoom(HOST, "1234", T0);
    expect(room.teams.map((team) => team.name)).toEqual(["Wettmeister", "Kleine Flamme"]);
    expect(room.teams.map((team) => team.figur)).toEqual(["wettmeister", "kleine-flamme"]);
    expect(room.teams.map((team) => team.score)).toEqual([0, 0]);
    expect(room.players).toHaveLength(1);
    expect(room.players[0]).toMatchObject({ id: HOST.id, teamId: "t1" });
    expect(room.phase).toBe("lobby");
    expect(activityCanStart(room)).toBe(false);
  });

  it("füllt Teams automatisch und startet nach dem Countdown von selbst", () => {
    let room = createActivityRoom(HOST, "1234", T0);
    expect(activityCanStart(room)).toBe(false);
    expect(() => startActivity(room, HOST.id, T0, seeded(), TERMS)).toThrow();
    // Das zweite Handy landet automatisch im anderen Team.
    room = joinActivity(room, SELINA, T0);
    expect(room.players.find((player) => player.id === SELINA.id)?.teamId).toBe("t2");
    // Erst Figur und Farbe wählen macht fertig – vorher startet nichts.
    expect(activityCanStart(room)).toBe(false);
    expect(room.nextAt).toBeNull();
    room = setActivityFigur(room, HOST.id, "funke", "messing", T0);
    expect(activityCanStart(room)).toBe(false);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
    expect(activityCanStart(room)).toBe(true);
    expect(room.nextAt).toBe(T0 + ACTIVITY_AUTOSTART_MS);
    expect(advanceActivity(room, room.nextAt! - 1).phase).toBe("lobby");
    const started = advanceActivity(room, room.nextAt!);
    expect(started.phase).toBe("spiel");
    expect(started.teamId).toBe("t1");
    expect(() => startActivity(room, SELINA.id, T0, seeded(), TERMS)).toThrow();
  });

  it("erlaubt Teamnamen frei zu wählen und beliebig viele weitere Teams", () => {
    let room = createActivityRoom(HOST, "1234", T0);
    room = renameActivityTeam(room, HOST.id, "t1", "  Die  Maler  ", T0);
    expect(room.teams[0]!.name).toBe("Die Maler");
    room = addActivityTeam(room, HOST.id, T0);
    room = addActivityTeam(room, HOST.id, T0);
    expect(room.teams).toHaveLength(4);
    expect(room.totalTurns).toBe(4 * room.totalRounds);
    for (let index = 5; index <= 8; index += 1) {
      room = addActivityTeam(room, HOST.id, T0);
      expect(room.teams.at(-1)!.name).toBe(`Team ${index}`);
    }
    expect(room.teams).toHaveLength(8);
    expect(room.totalTurns).toBe(8 * room.totalRounds);
    expect(() => renameActivityTeam(room, SELINA.id, "t1", "Fremd", T0)).toThrow();
    expect(() => renameActivityTeam(room, HOST.id, "t1", "   ", T0)).toThrow();
  });

  it("lässt ein weiteres Handy auch in der laufenden Runde ins kleinste Team", () => {
    const room = startedRoom();
    const joined = joinActivity(room, LUKAS, T0 + 2000);
    expect(joined.players.find((player) => player.id === LUKAS.id)?.teamId).toBe("t1");
    // Wer schon dabei ist, bleibt dabei und wird nicht doppelt eingetragen.
    expect(joinActivity(joined, SELINA, T0 + 2000).players).toHaveLength(3);
  });
});

describe("Activity: Begriff bleibt geheim", () => {
  it("gibt den Begriff nur der darstellenden Person, nie dem TV oder dem anderen Team", () => {
    let room = startedRoom();
    const term = room.term!;
    expect(term).toBeTruthy();
    expect(room.teamId).toBe("t1");
    expect(room.turnEndsAt).toBe(T0 + 1000 + ACTIVITY_TURN_MS);

    // Vor dem Ziehen: niemand hat den Begriff.
    const tvBefore = publicActivity(room, "tv", T0 + 1001);
    expect(tvBefore.term).toBeNull();
    expect(tvBefore.category).toBe(term.category);
    expect(publicActivity(room, "play", T0 + 1001, HOST.id).term).toBeNull();

    // Nico zieht als Erste aus Team 1.
    room = claimActivityPresenter(room, HOST.id, T0 + 1001);
    const tv = publicActivity(room, "tv", T0 + 1002);
    expect(tv.term).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(term.term);
    const otherTeam = publicActivity(room, "play", T0 + 1002, SELINA.id);
    expect(otherTeam.term).toBeNull();
    expect(JSON.stringify(otherTeam)).not.toContain(term.term);
    const hostView = publicActivity(room, "play", T0 + 1002, HOST.id);
    expect(hostView.term).toEqual(term);
    expect(hostView.category).toBe(term.category);
    expect(hostView.me?.isPresenter).toBe(true);
  });

  it("lässt nur das aktive Team ziehen; ein Teammitglied kann übernehmen", () => {
    let room = startedRoom();
    // Team 2 ist nicht dran.
    expect(() => claimActivityPresenter(room, SELINA.id, T0 + 1100)).toThrow();
    // Lukas verstärkt Team 1.
    let room2 = createActivityRoom(HOST, "1234", T0);
    room2 = joinActivity(room2, LUKAS, T0);
    room2 = setActivityTeam(room2, LUKAS.id, "t1", T0);
    room2 = joinActivity(room2, SELINA, T0);
    room2 = setActivityTeam(room2, SELINA.id, "t2", T0);
    room2 = setActivityFigur(room2, HOST.id, "funke", "messing", T0);
    room2 = setActivityFigur(room2, LUKAS.id, "kiesel", "rost", T0);
    room2 = setActivityFigur(room2, SELINA.id, "feder", "licht", T0);
    room2 = startActivity(room2, HOST.id, T0, seeded(), TERMS);
    room2 = claimActivityPresenter(room2, HOST.id, T0 + 100);
    expect(() => claimActivityPresenter(room2, LUKAS.id, T0 + 200)).toThrow();
    room2 = claimActivityPresenter(room2, LUKAS.id, T0 + 200, true);
    expect(room2.presenterId).toBe(LUKAS.id);
    expect(publicActivity(room2, "play", T0 + 201, HOST.id).term).toBeNull();
    expect(publicActivity(room2, "play", T0 + 201, LUKAS.id).term).toBeTruthy();
    expect(room.players).toHaveLength(2);
  });
});

describe("Activity: Richtig, Weiter und Zeit", () => {
  it("Richtig gibt einen Punkt und bringt den nächsten Begriff, Weiter keinen Punkt", () => {
    let room = startedRoom();
    room = claimActivityPresenter(room, HOST.id, T0 + 1100);
    const first = room.term!;
    room = answerActivity(room, HOST.id, "weiter", T0 + 2000, first.id);
    expect(room.teams[0]!.score).toBe(0);
    expect(room.currentTurn).toEqual({ points: 0, terms: 1 });
    const second = room.term!;
    expect(second.id).not.toBe(first.id);
    room = answerActivity(room, HOST.id, "richtig", T0 + 3000, second.id);
    expect(room.teams[0]!.score).toBe(1);
    expect(room.teams[1]!.score).toBe(0);
    expect(room.currentTurn).toEqual({ points: 1, terms: 2 });
    expect(room.term!.id).not.toBe(second.id);
    // Gleiche Zuguhr läuft weiter.
    expect(room.turnEndsAt).toBe(T0 + 1000 + ACTIVITY_TURN_MS);
  });

  it("weist fremde Tipps, veraltete Begriffe und Tipps nach Ablauf der Zeit ab", () => {
    let room = startedRoom();
    room = claimActivityPresenter(room, HOST.id, T0 + 1100);
    expect(() => answerActivity(room, SELINA.id, "richtig", T0 + 1200)).toThrow();
    expect(() => answerActivity(room, HOST.id, "richtig", T0 + 1200, "falsch")).toThrow();
    expect(() =>
      answerActivity(room, HOST.id, "richtig", T0 + 1000 + ACTIVITY_TURN_MS),
    ).toThrow();
    expect(room.teams[0]!.score).toBe(0);
  });

  it("wiederholt innerhalb einer Partie keinen Begriff", () => {
    let room = startedRoom(3);
    const seen = new Set<string>();
    const deck = activityDeck(TERMS, seeded());
    expect(room.deck).toHaveLength(deck.length);
    let now = T0 + 1000;
    while (room.phase !== "ergebnis") {
      if (room.phase === "zug_ende") {
        room = nextActivityTurn(room, HOST.id, now);
        continue;
      }
      if (!room.presenterId) {
        const member = room.players.find((player) => player.teamId === room.teamId);
        expect(member).toBeTruthy();
        room = claimActivityPresenter(room, member!.id, now);
      }
      const active = room.term!;
      expect(active).toBeTruthy();
      expect(seen.has(active.id)).toBe(false);
      seen.add(active.id);
      now = Math.min(room.turnEndsAt! - 1, now + 10);
      room = answerActivity(room, room.presenterId!, "weiter", now, active.id);
    }
    // Jeder Begriff des Decks kommt genau einmal dran, keiner doppelt.
    expect(seen.size).toBe(TERMS.length);
    for (const entry of deck) {
      expect(seen.has(entry.id)).toBe(true);
    }
  });

  it("wechselt nach Ablauf der Zeit das Team und zeigt das Zwischenergebnis", () => {
    let room = startedRoom(2);
    room = claimActivityPresenter(room, HOST.id, T0 + 1100);
    room = answerActivity(room, HOST.id, "richtig", T0 + 2100);
    room = answerActivity(room, HOST.id, "richtig", T0 + 3100);
    room = answerActivity(room, HOST.id, "weiter", T0 + 4100);
    const endAt = T0 + 1000 + ACTIVITY_TURN_MS;
    expect(advanceActivity(room, endAt - 1)).toBe(room);
    room = advanceActivity(room, endAt);
    expect(room.phase).toBe("zug_ende");
    expect(room.term).toBeNull();
    expect(room.presenterId).toBeNull();
    expect(room.lastTurn).toMatchObject({ round: 1, teamId: "t1", points: 2, terms: 3 });
    expect(room.nextAt).toBe(endAt + ACTIVITY_BREAK_MS);
    const tv = publicActivity(room, "tv", endAt);
    expect(tv.term).toBeNull();
    expect(tv.nextTeamId).toBe("t2");
    expect(tv.lastTurn?.points).toBe(2);
    expect(tv.teams.map((team) => team.score)).toEqual([2, 0]);

    // Pause vorbei: Team 2 ist dran, Runde bleibt 1.
    room = advanceActivity(room, endAt + ACTIVITY_BREAK_MS);
    expect(room.phase).toBe("spiel");
    expect(room.teamId).toBe("t2");
    expect(room.round).toBe(1);
    expect(room.turnIndex).toBe(1);
    expect(room.term).not.toBeNull();
    expect(room.turnEndsAt).toBe(endAt + ACTIVITY_BREAK_MS + ACTIVITY_TURN_MS);

    // Gastgeber kann die Pause überspringen, aber nur in der Pause.
    expect(() => nextActivityTurn(room, HOST.id, endAt + ACTIVITY_BREAK_MS + 1)).toThrow();
    let breakRoom = advanceActivity(room, endAt + ACTIVITY_BREAK_MS + ACTIVITY_TURN_MS);
    expect(breakRoom.phase).toBe("zug_ende");
    expect(() => nextActivityTurn(breakRoom, SELINA.id, breakRoom.nextAt!)).toThrow();
    breakRoom = nextActivityTurn(breakRoom, HOST.id, breakRoom.nextAt! - 5000);
    expect(breakRoom.phase).toBe("spiel");
    expect(breakRoom.teamId).toBe("t1");
    expect(breakRoom.round).toBe(2);
  });

  it("spielt mehrere Runden und kürt am Ende das Team mit mehr Punkten", () => {
    let room = startedRoom(2);
    let now = T0 + 1000;
    // Pro Zug: Team 1 holt 2 Punkte, Team 2 holt 1 Punkt – nach zwei Runden 4:2.
    const plan: Record<string, ("richtig" | "weiter")[]> = { t1: ["richtig", "richtig"], t2: ["weiter", "richtig"] };
    while (room.phase !== "ergebnis") {
      now += 100;
      if (room.phase === "zug_ende") {
        room = nextActivityTurn(room, HOST.id, now);
        continue;
      }
      if (!room.presenterId) {
        const member = room.players.find((player) => player.teamId === room.teamId)!;
        room = claimActivityPresenter(room, member.id, now);
        for (const outcome of plan[room.teamId!] ?? []) {
          room = answerActivity(room, room.presenterId!, outcome, now, room.term!.id);
          now += 100;
        }
        room = advanceActivity(room, room.turnEndsAt!);
      }
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.results).toHaveLength(4);
    expect(room.teams.map((team) => team.score)).toEqual([4, 2]);
    expect(room.winnerIds).toEqual(["t1"]);
    const tv = publicActivity(room, "tv", now);
    expect(tv.term).toBeNull();
    expect(tv.winnerTeamIds).toEqual(["t1"]);
    expect(tv.tied).toBe(false);
    expect(tv.results.map((result) => result.round)).toEqual([1, 1, 2, 2]);
  });

  it("erkennt Gleichstand und eine Partie ohne Punkte", () => {
    let room = startedRoom(1);
    // 2 Züge, niemand trifft.
    room = claimActivityPresenter(room, HOST.id, T0 + 1100);
    room = advanceActivity(room, room.turnEndsAt!);
    room = nextActivityTurn(room, HOST.id, room.nextAt!);
    room = claimActivityPresenter(room, SELINA.id, T0 + 200_000);
    room = advanceActivity(room, room.turnEndsAt!);
    expect(room.phase).toBe("ergebnis");
    expect(room.winnerIds).toEqual([]);
    const tv = publicActivity(room, "tv", T0 + 300_000);
    expect(tv.tied).toBe(true);
    expect(tv.winnerTeamIds).toEqual([]);
  });

  it("spielt mit drei Teams reihum und drei Runden", () => {
    let room = createActivityRoom(HOST, "1234", T0);
    room = joinActivity(room, SELINA, T0);
    room = joinActivity(room, LUKAS, T0);
    room = setActivityTeam(room, SELINA.id, "t2", T0);
    room = addActivityTeam(room, HOST.id, T0);
    room = setActivityTeam(room, LUKAS.id, "t3", T0);
    room = setActivityRounds(room, HOST.id, 3, T0);
    room = setActivityFigur(room, HOST.id, "funke", "messing", T0);
    room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
    room = setActivityFigur(room, LUKAS.id, "kiesel", "rost", T0);
    room = startActivity(room, HOST.id, T0, seeded(), TERMS);
    expect(room.totalTurns).toBe(9);
    const order: string[] = [];
    let now = T0;
    while (room.phase !== "ergebnis") {
      now += 100;
      if (room.phase === "zug_ende") {
        room = nextActivityTurn(room, HOST.id, now);
        continue;
      }
      order.push(room.teamId!);
      room = advanceActivity(room, room.turnEndsAt!);
      if (room.phase === "spiel") {
        // Endstand nach letztem Zug.
        continue;
      }
    }
    expect(order).toEqual(["t1", "t2", "t3", "t1", "t2", "t3", "t1", "t2", "t3"]);
    expect(room.results).toHaveLength(9);
  });

  it("startet nach dem Ergebnis eine neue Partie mit denselben Teams und null Punkten", () => {
    let room = startedRoom(1);
    room = claimActivityPresenter(room, HOST.id, T0 + 1100);
    room = answerActivity(room, HOST.id, "richtig", T0 + 1200);
    room = advanceActivity(room, room.turnEndsAt!);
    room = nextActivityTurn(room, HOST.id, room.nextAt!);
    room = advanceActivity(room, room.turnEndsAt!);
    expect(room.phase).toBe("ergebnis");
    expect(() => resetActivity(room, SELINA.id, T0 + 500_000)).toThrow();
    room = resetActivity(room, HOST.id, T0 + 500_000);
    expect(room.phase).toBe("lobby");
    expect(room.finished).toBe(false);
    expect(room.teams.map((team) => team.score)).toEqual([0, 0]);
    expect(room.teams).toHaveLength(2);
    expect(room.players.map((player) => player.teamId)).toEqual(["t1", "t2"]);
    expect(room.results).toEqual([]);
    expect(room.winnerIds).toEqual([]);
    expect(room.term).toBeNull();
    expect(activityCanStart(room)).toBe(true);
  });

  it("läuft nach zwei Stunden ohne Aktivität ab", () => {
    const room = createActivityRoom(HOST, "1234", T0);
    expect(isActivityExpired(room, T0 + 2 * 60 * 60_000 - 1)).toBe(false);
    expect(isActivityExpired(room, T0 + 2 * 60 * 60_000 + 1)).toBe(true);
  });
});
