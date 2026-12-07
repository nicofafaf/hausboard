import { describe, expect, it } from "vitest";
import {
  advanceWelt,
  allReadyWelt,
  answerWelt,
  createWeltRoom,
  endSeriesWelt,
  joinWelt,
  nextMatchWelt,
  optionCountFor,
  publicWelt,
  reattachWelt,
  resetSeriesWelt,
  setWeltReady,
  settleWelt,
  startWelt,
  touchWelt,
  visitWelt,
  weltPlayerByToken,
  WELT_AWAY_MS,
  WELT_COUNTDOWN_MS,
  WELT_OFFLINE_MS,
  WELT_REIZ_GRACE_MS,
  WELT_REIZ_MS,
  WELT_RESULT_MS,
  WELT_RETURN_GAP_MS,
  WELT_ROUNDS,
  WELT_TIE_MS,
} from "./engine";
import type { WeltRoom } from "./engine";

const host = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };

let seed = 7;
function random(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

function lobby(players = [host, selina]): WeltRoom {
  let room = createWeltRoom(host, "4242", 1_000, "token-nico");
  for (const player of players.slice(1)) {
    room = joinWelt(room, player, 1_000, `token-${player.name.toLowerCase()}`);
  }
  for (const player of room.players) {
    room = setWeltReady(room, player.id, true, 1_100);
  }
  return room;
}

function started(players = [host, selina]): WeltRoom {
  const room = startWelt(lobby(players), host.id, 2_000);
  return advanceWelt(room, 2_000 + WELT_COUNTDOWN_MS, random);
}

/** Spielt eine volle Runde (fünf Reize); jede Person antwortet richtig. */
function playMatch(room: WeltRoom, now: number, players: string[]): WeltRoom {
  let current = room;
  let clock = now;
  for (let round = 1; round <= WELT_ROUNDS; round += 1) {
    expect(current.phase).toBe("reiz");
    const correct = current.reiz!.correctOptionId;
    let offset = 120;
    for (const playerId of players) {
      current = answerWelt(current, playerId, correct, 10, current.reiz!.shownAt + offset);
      offset += 80;
    }
    expect(current.phase).toBe("aufloesung");
    clock = current.phaseAt + WELT_RESULT_MS;
    current = advanceWelt(current, clock, random);
    if (round < WELT_ROUNDS) {
      expect(current.phase).toBe("countdown");
      clock = current.phaseAt + WELT_COUNTDOWN_MS;
      current = advanceWelt(current, clock, random);
    }
  }
  return current;
}

describe("Spielewelt: Raum, Plätze und Beitritt", () => {
  it("legt eine Bühne an und nimmt Gäste nur als Mitspieler", () => {
    const room = createWeltRoom(host, "1001", 1_000, "t1");
    expect(room.phase).toBe("lobby");
    expect(room.players).toHaveLength(1);
    expect(() => createWeltRoom({ id: "g:1", name: "Gast", guest: true }, "1002")).toThrow();
    const joined = joinWelt(room, { id: "g:1", name: "Gast", guest: true }, 1_100, "t2");
    expect(joined.players).toHaveLength(2);
    expect(joined.players[1]?.guest).toBe(true);
  });

  it("nimmt genau acht Personen auf und weist die neunte ab", () => {
    let room = createWeltRoom(host, "1003", 1_000, "t-host");
    for (let index = 0; index < 7; index += 1) {
      room = joinWelt(
        room,
        { id: `g:${index}`, name: `Gast ${index}`, guest: true },
        1_000,
        `t-${index}`,
      );
    }
    expect(room.players).toHaveLength(8);
    expect(publicWelt(room, "tv", 1_000).seats).toBe(8);
    expect(publicWelt(room, "tv", 1_000).players).toHaveLength(8);
    expect(() =>
      joinWelt(room, { id: "g:8", name: "Zu viel", guest: true }, 1_000, "t-8"),
    ).toThrow();
    const running = started();
    expect(() => joinWelt(running, lukas, 4_000, "t-neu")).toThrow();
  });

  it("startet erst, wenn alle bereit sind und mindestens zwei mitspielen", () => {
    const room = createWeltRoom(host, "1004", 1_000, "t");
    expect(allReadyWelt(room)).toBe(false);
    expect(() => startWelt(room, host.id, 1_100)).toThrow();
    const withGuest = joinWelt(room, selina, 1_100, "t2");
    expect(() => startWelt(withGuest, host.id, 1_200)).toThrow();
    const ready = setWeltReady(withGuest, host.id, true, 1_200);
    expect(allReadyWelt(ready)).toBe(false);
    const both = setWeltReady(ready, selina.id, true, 1_200);
    expect(allReadyWelt(both)).toBe(true);
    expect(() => startWelt(both, selina.id, 1_300)).toThrow();
    expect(startWelt(both, host.id, 1_300).phase).toBe("countdown");
  });

  it("erlaubt „trotzdem starten“ bewusst und nur für die Gastgeber-Person", () => {
    let room = createWeltRoom(host, "1005", 1_000, "t");
    room = joinWelt(room, selina, 1_100, "t2");
    room = setWeltReady(room, host.id, true, 1_200);
    expect(room.players.find((player) => player.id === selina.id)?.ready).toBe(false);
    expect(() => startWelt(room, host.id, 1_300)).toThrow();
    expect(() => startWelt(room, selina.id, 1_300, { force: true })).toThrow();
    const forced = startWelt(room, host.id, 1_300, { force: true });
    expect(forced.phase).toBe("countdown");
    expect(forced.match).toBe(1);
    expect(forced.players.every((player) => player.ready)).toBe(true);
  });
});

describe("Spielewelt: Reconnect", () => {
  it("bringt dieselbe Person über den Resume-Token an denselben Platz zurück", () => {
    const room = lobby();
    const token = weltPlayerByToken(room, "token-selina")?.resumeToken;
    expect(token).toBe("token-selina");
    const again = joinWelt(
      room,
      { id: "g:neue-sitzung", name: "Selina", guest: true },
      20_000,
      "token-selina",
    );
    expect(again.players).toHaveLength(2);
    const selinaPlayer = again.players.find((player) => player.id === selina.id)!;
    expect(selinaPlayer.resumeToken).toBe("token-selina");
    expect(selinaPlayer.name).toBe("Selina");
  });

  it("behält Punkte und Bereitschaft beim Wiederkommen", () => {
    let room = started();
    room = answerWelt(room, host.id, room.reiz!.correctOptionId, 10, room.reiz!.shownAt + 200);
    room = settleWelt(room, room.phaseAt + 10);
    const rejoined = joinWelt(room, host, 4_000, "token-nico");
    expect(rejoined.players.find((player) => player.id === host.id)?.score).toBe(1);
    expect(rejoined.players.find((player) => player.id === host.id)?.ready).toBe(true);
    expect(rejoined.players).toHaveLength(2);
  });

  it("markiert nach 90 s als „weg“, löscht aber nichts", () => {
    const room = started();
    const early = publicWelt(room, "tv", room.updatedAt + WELT_OFFLINE_MS + 1);
    expect(early.players.every((player) => !player.online)).toBe(true);
    expect(early.players.every((player) => player.presence === "kurz-weg")).toBe(true);
    const late = publicWelt(room, "tv", room.updatedAt + WELT_AWAY_MS + 1);
    expect(late.players.every((player) => player.away)).toBe(true);
    expect(late.players.every((player) => player.presence === "weg")).toBe(true);
    expect(late.players).toHaveLength(2);
    expect(late.players.map((player) => player.score)).toEqual([0, 0]);
  });

  it("lässt ein frisch dazukommendes Gerät nicht den Platz einer anderen Person übernehmen", () => {
    const room = lobby();
    const foreign = joinWelt(
      room,
      { id: "g:fremd", name: "Fremd", guest: true },
      room.updatedAt + 100,
      "token-selina",
    );
    expect(foreign.players).toHaveLength(3);
    expect(foreign.players.find((player) => player.id === selina.id)?.name).toBe("Selina");
    const later = joinWelt(
      room,
      { id: "g:selina-neu", name: "Selina", guest: true },
      1_100 + WELT_RETURN_GAP_MS + 1,
      "token-selina",
    );
    expect(later.players).toHaveLength(2);
    expect(later.players.find((player) => player.id === selina.id)?.id).toBe(selina.id);
  });

  it("meldet „X ist zurück“ nach einer Pause und hält den Platz", () => {
    const room = lobby();
    const backAt = 1_100 + WELT_RETURN_GAP_MS + 1;
    const back = reattachWelt(room, "token-selina", backAt);
    expect(back?.playerId).toBe(selina.id);
    expect(back?.room.lastReturn?.name).toBe("Selina");
    expect(publicWelt(back!.room, "tv", backAt + 1).notice?.name).toBe("Selina");
    const silent = publicWelt(back!.room, "tv", backAt + 60_000);
    expect(silent.notice).toBeNull();
    expect(touchWelt(back!.room, selina.id, 2_000).players).toHaveLength(2);
    const heartbeats = touchWelt(room, selina.id, 1_100 + WELT_RETURN_GAP_MS + 1);
    expect(heartbeats.lastReturn).toBeNull();
    const touched = visitWelt(room, selina.id, 1_100 + WELT_RETURN_GAP_MS + 1);
    expect(touched.lastReturn?.name).toBe("Selina");
    expect(publicWelt(touched, "tv", 1_100 + WELT_RETURN_GAP_MS + 2).notice?.name).toBe(
      "Selina",
    );
  });
});

describe("Spielewelt: Reize und Fairness", () => {
  it("zeigt den Reiz erst nach dem Countdown und liefert 2 bis 4 Felder", () => {
    const room = lobby();
    const countdown = startWelt(room, host.id, 2_000);
    expect(countdown.phase).toBe("countdown");
    expect(publicWelt(countdown, "tv", 2_100).reiz).toBeNull();
    const first = advanceWelt(countdown, 2_000 + WELT_COUNTDOWN_MS, random);
    expect(first.phase).toBe("reiz");
    expect(first.reiz?.options).toHaveLength(2);
    expect(optionCountFor(1)).toBe(2);
    expect(optionCountFor(3)).toBe(4);
    expect(optionCountFor(5)).toBe(4);
  });

  it("belohnt die schnellste richtige Antwort und ignoriert die langsamere", () => {
    const room = started();
    const shownAt = room.reiz!.shownAt;
    const correct = room.reiz!.correctOptionId;
    const withNico = answerWelt(room, host.id, correct, 12, shownAt + 300);
    const done = answerWelt(withNico, selina.id, correct, 12, shownAt + 320);
    expect(done.phase).toBe("aufloesung");
    expect(done.players.find((player) => player.id === host.id)?.score).toBe(1);
    expect(done.players.find((player) => player.id === selina.id)?.score).toBe(0);
    expect(done.results.at(-1)?.ms).toBe(300);
  });

  it("gibt bei weniger als 5 ms Unterschied beiden den Punkt", () => {
    let room = started();
    const shownAt = room.reiz!.shownAt;
    const correct = room.reiz!.correctOptionId;
    room = answerWelt(room, host.id, correct, 10, shownAt + 250);
    room = answerWelt(room, selina.id, correct, 10, shownAt + 250 + WELT_TIE_MS - 1);
    expect(room.results.at(-1)?.winnerIds).toEqual([host.id, selina.id]);
    expect(room.players.map((player) => player.score)).toEqual([1, 1]);
  });

  it("gibt bei 6 ms Unterschied nur der schnelleren Person den Punkt", () => {
    let room = started();
    const shownAt = room.reiz!.shownAt;
    const correct = room.reiz!.correctOptionId;
    room = answerWelt(room, host.id, correct, 10, shownAt + 250);
    room = answerWelt(room, selina.id, correct, 10, shownAt + 250 + WELT_TIE_MS + 1);
    expect(room.results.at(-1)?.winnerIds).toEqual([host.id]);
  });

  it("gibt für ein falsches Feld keinen Punkt und sperrt die Person", () => {
    let room = started();
    const shownAt = room.reiz!.shownAt;
    const wrong = room.reiz!.options.find(
      (option) => option.id !== room.reiz!.correctOptionId,
    )!;
    room = answerWelt(room, host.id, wrong.id, 20, shownAt + 300);
    const afterSecondTry = answerWelt(room, host.id, room.reiz!.correctOptionId, 20, shownAt + 320);
    expect(afterSecondTry.answers).toHaveLength(1);
    room = answerWelt(afterSecondTry, selina.id, room.reiz!.correctOptionId, 20, shownAt + 900);
    expect(room.players.find((player) => player.id === host.id)?.score).toBe(0);
    expect(room.players.find((player) => player.id === selina.id)?.score).toBe(1);
    expect(room.results.at(-1)?.ms).toBe(900);
  });

  it("nimmt die Client-Zeit nicht als Wahrheit", () => {
    const room = started();
    const shownAt = room.reiz!.shownAt;
    const answered = answerWelt(room, host.id, room.reiz!.correctOptionId, 1, shownAt + 400);
    expect(answered.answers[0]?.serverMs).toBe(400);
    expect(answered.answers[0]?.clientMs).toBe(1);
  });

  it("wertet bei Zeitablauf ohne Antwort ohne Sieger", () => {
    const room = started();
    const timedOut = advanceWelt(room, room.nextAt! + WELT_REIZ_GRACE_MS + 1, random);
    expect(timedOut.phase).toBe("aufloesung");
    expect(timedOut.results.at(-1)?.winnerIds).toEqual([]);
    expect(timedOut.players.map((player) => player.score)).toEqual([0, 0]);
  });
});

describe("Spielewelt: Serie über mehrere Runden", () => {
  it("spielt fünf Reize, beendet die Runde und behält die Serienpunkte", () => {
    const first = playMatch(started(), 2_000 + WELT_COUNTDOWN_MS, [host.id, selina.id]);
    expect(first.phase).toBe("ergebnis");
    expect(first.match).toBe(1);
    expect(first.results).toHaveLength(WELT_ROUNDS);
    expect(first.finished).toBe(false);
    expect(first.players.find((player) => player.id === host.id)?.score).toBe(5);
    expect(first.players.find((player) => player.id === selina.id)?.score).toBe(0);
    expect(first.players.find((player) => player.id === host.id)?.lastPoints).toBe(5);
    expect(publicWelt(first, "tv", first.updatedAt).series.matchWinners).toEqual(["Nico"]);
  });

  it("startet die nächste Runde mit denselben Punkten", () => {
    const first = playMatch(started(), 2_000 + WELT_COUNTDOWN_MS, [host.id, selina.id]);
    const second = nextMatchWelt(first, host.id, first.updatedAt + 1_000);
    expect(second.phase).toBe("countdown");
    expect(second.match).toBe(2);
    expect(second.players.find((player) => player.id === host.id)?.score).toBe(5);
    expect(second.players.find((player) => player.id === host.id)?.matchPoints).toBe(0);
    expect(second.players.find((player) => player.id === host.id)?.lastPoints).toBe(5);
    expect(() => nextMatchWelt(second, host.id, second.updatedAt)).toThrow();
    const played = advanceWelt(second, second.phaseAt + WELT_COUNTDOWN_MS, random);
    expect(played.phase).toBe("reiz");
  });

  it("zeigt in der Serientabelle Platz, Punkte und letzte Runde", () => {
    const first = playMatch(started(), 2_000 + WELT_COUNTDOWN_MS, [host.id, selina.id]);
    const view = publicWelt(first, "tv", first.updatedAt);
    expect(view.series.rows.map((row) => [row.name, row.score, row.lastPoints, row.place])).toEqual([
      ["Nico", 5, 5, 1],
      ["Selina", 0, 0, 2],
    ]);
  });

  it("beendet die Serie nur nach einer Runde und startet sie auf Wunsch neu", () => {
    const first = playMatch(started(), 2_000 + WELT_COUNTDOWN_MS, [host.id, selina.id]);
    expect(() => endSeriesWelt(first, selina.id, first.updatedAt)).toThrow();
    const end = endSeriesWelt(first, host.id, first.updatedAt + 10);
    expect(end.phase).toBe("siegerehrung");
    expect(end.finished).toBe(true);
    expect(publicWelt(end, "tv", end.updatedAt).series.leading).toEqual(["Nico"]);
    expect(() => resetSeriesWelt(end, selina.id, end.updatedAt)).toThrow();
    const again = resetSeriesWelt(end, host.id, end.updatedAt + 10);
    expect(again.phase).toBe("lobby");
    expect(again.match).toBe(0);
    expect(again.players.map((player) => player.score)).toEqual([0, 0]);
    expect(again.players.every((player) => !player.ready)).toBe(true);
  });

  it("kann aus der Siegerehrung mit alten Punkten weiterlaufen", () => {
    const first = playMatch(started(), 2_000 + WELT_COUNTDOWN_MS, [host.id, selina.id]);
    const end = endSeriesWelt(first, host.id, first.updatedAt + 10);
    const next = nextMatchWelt(end, host.id, end.updatedAt + 10);
    expect(next.phase).toBe("countdown");
    expect(next.match).toBe(2);
    expect(next.players.find((player) => player.id === host.id)?.score).toBe(5);
  });
});

describe("Spielewelt: öffentliche Sicht", () => {
  it("verrät die richtige Antwort erst nach der Auflösung", () => {
    let room = started();
    const during = publicWelt(room, "play", room.reiz!.shownAt + 100, host.id);
    expect(during.reveal).toBeNull();
    expect(JSON.stringify(during)).not.toContain("correctOptionId");
    expect(during.me?.answeredOptionId).toBeNull();
    room = answerWelt(room, host.id, room.reiz!.correctOptionId, 10, room.reiz!.shownAt + 150);
    const afterAnswer = publicWelt(room, "play", room.reiz!.shownAt + 200, host.id);
    expect(afterAnswer.me?.answeredOptionId).toBe(room.reiz!.correctOptionId);
    expect(afterAnswer.answeredIds).toEqual([host.id]);
    room = answerWelt(room, selina.id, room.reiz!.correctOptionId, 10, room.reiz!.shownAt + 400);
    const revealed = publicWelt(room, "tv", room.phaseAt + 10);
    expect(revealed.reveal?.winnerIds).toEqual([host.id]);
    expect(revealed.reveal?.ms).toBe(150);
  });

  it("zeigt den Resume-Token nie nach außen", () => {
    const room = lobby();
    expect(JSON.stringify(publicWelt(room, "tv", 2_000))).not.toContain("token-");
  });
});
