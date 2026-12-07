import { describe, expect, it } from "vitest";
import {
  advanceWelt,
  answerWelt,
  createWeltRoom,
  joinWelt,
  publicWelt,
  setWeltReady,
  startWelt,
  WELT_COUNTDOWN_MS,
  WELT_REIZ_GRACE_MS,
  WELT_REIZ_MS,
  WELT_RESULT_MS,
} from "./engine";
import type { WeltRoom } from "./engine";

const host = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

let seed = 11;
function random(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

function started(players = [host, selina]): WeltRoom {
  let room = createWeltRoom(host, "4242", 1_000, "token-nico");
  for (const player of players.slice(1)) {
    room = joinWelt(room, player, 1_000, `token-${player.name.toLowerCase()}`);
  }
  for (const player of room.players) room = setWeltReady(room, player.id, true, 1_100);
  room = startWelt(room, host.id, 2_000);
  return advanceWelt(room, 2_000 + WELT_COUNTDOWN_MS, random);
}

/** Beide tippen das angezeigte Ziel; Selina ist jeweils schneller. */
function playRound(room: WeltRoom): WeltRoom {
  const correct = room.reiz!.correctOptionId;
  const shownAt = room.reiz!.shownAt;
  let next = answerWelt(room, selina.id, correct, 10, shownAt + 120);
  next = answerWelt(next, host.id, correct, 10, shownAt + 200);
  return next;
}

function nextRoundStart(room: WeltRoom): WeltRoom {
  let next = advanceWelt(room, room.nextAt!, random);
  expect(next.phase).toBe("countdown");
  next = advanceWelt(next, next.nextAt!, random);
  expect(next.phase).toBe("reiz");
  return next;
}

describe("Audit-Regressionen: Handy verrät die Lösung nicht", () => {
  it("lässt das Ziel im laufenden Reiz aus dem Handy-State weg", () => {
    const room = started();
    const tv = publicWelt(room, "tv", room.updatedAt);
    const play = publicWelt(room, "play", room.updatedAt, host.id);

    expect(tv.reiz?.target).not.toBeNull();
    expect(play.reiz?.target).toBeNull();
    expect(JSON.stringify(play)).not.toContain('"target":{');
    expect(play.reveal).toBeNull();

    // Auch nach dem eigenen Tipp bleibt der Reiz geheim, bis alle dran waren.
    let answered = answerWelt(
      room,
      host.id,
      room.reiz!.correctOptionId,
      10,
      room.reiz!.shownAt + 100,
    );
    const during = publicWelt(answered, "play", answered.updatedAt, host.id);
    expect(during.phase).toBe("reiz");
    expect(during.reiz?.target).toBeNull();
    expect(during.reveal).toBeNull();

    answered = answerWelt(
      answered,
      selina.id,
      answered.reiz!.correctOptionId,
      10,
      answered.reiz!.shownAt + 140,
    );

    // Erst die Auswertung nennt das richtige Ziel.
    expect(answered.phase).toBe("aufloesung");
    const after = publicWelt(answered, "play", answered.updatedAt, host.id);
    expect(after.phase).toBe("aufloesung");
    expect(after.reveal?.correct).toEqual(room.reiz!.target);
    expect(after.reveal?.correctOptionId).toBe(room.reiz!.correctOptionId);
  });

  it("legt das richtige Feld nicht immer auf dieselbe Position", () => {
    const positions = new Set<number>();
    for (let round = 0; round < 20; round += 1) {
      const room = started();
      positions.add(room.reiz!.options.findIndex((option) => option.id === room.reiz!.correctOptionId));
    }
    expect(positions.size).toBeGreaterThan(1);
  });
});

describe("Audit-Regressionen: Duell-Auswertung", () => {
  it("gibt bei fünf Runden mit zwei richtigen Tipps in jeder Runde 0:5", () => {
    let room = started();
    for (let round = 1; round <= 5; round += 1) {
      expect(room.phase).toBe("reiz");
      expect(room.round).toBe(round);
      room = playRound(room);
      expect(room.phase).toBe("aufloesung");
      const result = room.results.at(-1)!;
      expect(result.round).toBe(round);
      expect(result.winnerIds).toEqual([selina.id]);
      expect(result.winnerNames).toEqual(["Selina"]);
      room = round < 5 ? nextRoundStart(room) : advanceWelt(room, room.nextAt!, random);
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.players.find((player) => player.id === host.id)?.score).toBe(0);
    expect(room.players.find((player) => player.id === selina.id)?.score).toBe(5);
    const view = publicWelt(room, "tv", room.updatedAt);
    expect(view.series.matchWinners).toEqual(["Selina"]);
    expect(view.series.matchTied).toBe(false);
    expect(view.series.leading).toEqual(["Selina"]);
  });

  it("wertet einen alten Feld-Tipp nicht als falschen Tipp der neuen Runde", () => {
    let room = started();
    const oldCorrect = room.reiz!.correctOptionId;
    const oldIds = room.reiz!.options.map((option) => option.id);
    room = playRound(room);
    room = nextRoundStart(room);
    const freshIds = room.reiz!.options.map((option) => option.id);
    expect(freshIds.some((id) => oldIds.includes(id))).toBe(false);
    expect(() => answerWelt(room, host.id, oldCorrect, 10, room.reiz!.shownAt + 50)).toThrow(
      "Unbekanntes Feld",
    );
    expect(room.answers).toHaveLength(0);
    const current = room.reiz!.correctOptionId;
    expect(() => answerWelt(room, host.id, current, 10, room.reiz!.shownAt + 60, 1)).toThrow(
      "Runde schon vorbei",
    );
    const answered = answerWelt(room, host.id, current, 10, room.reiz!.shownAt + 70, 2);
    expect(answered.answers.at(-1)?.optionId).toBe(current);
  });

  it("nimmt einen Tipp im kurzen Gnadenfenster nach dem sichtbaren Ende noch an", () => {
    const room = started();
    const visibleEnd = room.nextAt!;
    const waiting = advanceWelt(room, visibleEnd, random);
    expect(waiting.phase).toBe("reiz");
    expect(waiting.nextAt).toBe(room.reiz!.shownAt + WELT_REIZ_MS + WELT_REIZ_GRACE_MS);
    const late = answerWelt(waiting, host.id, waiting.reiz!.correctOptionId, 10, visibleEnd + 300);
    expect(late.answers).toHaveLength(1);
    const settled = advanceWelt(late, waiting.nextAt!, random);
    expect(settled.phase).toBe("aufloesung");
    expect(settled.results.at(-1)!.winnerIds).toEqual([host.id]);
  });
});

describe("Audit-Regressionen: Gleichstand und Rundenzähler", () => {
  it("erklärt 0:0 zum Gleichstand ohne Sieger und ohne Rang-1-Auszeichnung", () => {
    let room = started();
    for (let round = 1; round <= 5; round += 1) {
      room = advanceWelt(room, room.nextAt! + WELT_REIZ_GRACE_MS + 1, random);
      expect(room.phase).toBe("aufloesung");
      expect(room.results.at(-1)!.winnerIds).toEqual([]);
      room = advanceWelt(room, room.nextAt!, random);
      if (round < 5) room = advanceWelt(room, room.nextAt!, random);
    }
    expect(room.phase).toBe("ergebnis");
    const view = publicWelt(room, "tv", room.updatedAt + 1_000);
    expect(view.series.matchWinners).toEqual([]);
    expect(view.series.matchTied).toBe(true);
    expect(view.series.leading).toEqual([]);
    expect(view.series.leadingTied).toBe(true);
    expect(view.series.rows.map((row) => row.place)).toEqual([1, 1]);
    expect(view.series.rows.every((row) => row.score === 0)).toBe(true);
  });

  it("erklärt auch 5:5 zum Gleichstand und behält die Runden 1 bis 5", () => {
    let room = started();
    const seen: number[] = [];
    for (let round = 1; round <= 5; round += 1) {
      seen.push(room.round);
      const correct = room.reiz!.correctOptionId;
      room = answerWelt(room, host.id, correct, 10, room.reiz!.shownAt + 100);
      room = answerWelt(room, selina.id, correct, 10, room.reiz!.shownAt + 102);
      expect(room.results.at(-1)!.winnerIds).toHaveLength(2);
      room = round < 5 ? nextRoundStart(room) : advanceWelt(room, room.nextAt!, random);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5]);
    expect(room.results.map((result) => result.round)).toEqual([1, 2, 3, 4, 5]);
    expect(room.players.map((player) => player.score)).toEqual([5, 5]);
    const view = publicWelt(room, "tv", room.updatedAt);
    expect(view.series.matchWinners).toEqual([]);
    expect(view.series.matchTied).toBe(true);
    expect(view.series.leading).toEqual([]);
    expect(view.series.leadingTied).toBe(true);
  });
});
