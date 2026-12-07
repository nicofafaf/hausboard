import { describe, expect, it } from "vitest";
import {
  advanceWelt,
  answerWelt,
  canStartWelt,
  createWeltRoom,
  joinWelt,
  optionCountFor,
  publicWelt,
  restartWelt,
  setWeltReady,
  settleWelt,
  startWelt,
  touchWelt,
  WELT_COUNTDOWN_MS,
  WELT_OFFLINE_MS,
  WELT_RESULT_MS,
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
  let room = createWeltRoom(host, "4242", 1_000);
  for (const player of players.slice(1)) {
    room = joinWelt(room, player, 1_000);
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

describe("Spielewelt: Raum und Beitritt", () => {
  it("legt eine Bühne an und nimmt Gäste nur als Mitspieler", () => {
    const room = createWeltRoom(host, "1001", 1_000);
    expect(room.phase).toBe("lobby");
    expect(room.players).toHaveLength(1);
    expect(() => createWeltRoom({ id: "g:1", name: "Gast", guest: true }, "1002")).toThrow();
    const joined = joinWelt(room, { id: "g:1", name: "Gast", guest: true }, 1_100);
    expect(joined.players).toHaveLength(2);
    expect(joined.players[1]?.guest).toBe(true);
  });

  it("nimmt höchstens acht Personen und keine nach dem Start", () => {
    let room = createWeltRoom(host, "1003", 1_000);
    for (let index = 0; index < 7; index += 1) {
      room = joinWelt(room, { id: `g:${index}`, name: `Gast ${index}`, guest: true }, 1_000);
    }
    expect(room.players).toHaveLength(8);
    expect(() =>
      joinWelt(room, { id: "g:8", name: "Zu viel", guest: true }, 1_000),
    ).toThrow();
    const running = started();
    expect(() => joinWelt(running, lukas, 4_000)).toThrow();
  });

  it("startet erst, wenn alle bereit sind und mindestens zwei mitspielen", () => {
    const room = createWeltRoom(host, "1004", 1_000);
    expect(canStartWelt(room)).toBe(false);
    expect(() => startWelt(room, host.id, 1_100)).toThrow();
    const withGuest = joinWelt(room, selina, 1_100);
    expect(canStartWelt(withGuest)).toBe(false);
    const ready = setWeltReady(withGuest, host.id, true, 1_200);
    expect(canStartWelt(ready)).toBe(false);
    const both = setWeltReady(ready, selina.id, true, 1_200);
    expect(canStartWelt(both)).toBe(true);
    expect(() => startWelt(both, selina.id, 1_300)).toThrow();
    expect(startWelt(both, host.id, 1_300).phase).toBe("countdown");
  });
});

describe("Spielewelt: Runden und Fairness", () => {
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
    const nico = done.players.find((player) => player.id === host.id)!;
    const selinaPlayer = done.players.find((player) => player.id === selina.id)!;
    expect(nico.score).toBe(1);
    expect(selinaPlayer.score).toBe(0);
    expect(done.results.at(-1)?.ms).toBe(300);
  });

  it("gibt bei weniger als 5 ms Unterschied beiden den Punkt", () => {
    let room = started();
    const shownAt = room.reiz!.shownAt;
    const correct = room.reiz!.correctOptionId;
    room = answerWelt(room, host.id, correct, 10, shownAt + 250);
    room = answerWelt(room, selina.id, correct, 10, shownAt + 250 + WELT_TIE_MS - 1);
    const result = room.results.at(-1)!;
    expect(result.winnerIds).toEqual([host.id, selina.id]);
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
    const timedOut = advanceWelt(room, room.nextAt!, random);
    expect(timedOut.phase).toBe("aufloesung");
    expect(timedOut.results.at(-1)?.winnerIds).toEqual([]);
    expect(timedOut.players.map((player) => player.score)).toEqual([0, 0]);
  });

  it("spielt genau fünf Runden und endet dann", () => {
    let room = started();
    for (let round = 1; round <= WELT_ROUNDS; round += 1) {
      expect(room.round).toBe(round);
      expect(room.phase).toBe("reiz");
      const correct = room.reiz!.correctOptionId;
      room = answerWelt(room, host.id, correct, 10, room.reiz!.shownAt + 200);
      room = answerWelt(room, selina.id, correct, 10, room.reiz!.shownAt + 260);
      expect(room.phase).toBe("aufloesung");
      room = advanceWelt(room, room.phaseAt + WELT_RESULT_MS, random);
      if (round < WELT_ROUNDS) {
        expect(room.phase).toBe("countdown");
        room = advanceWelt(room, room.phaseAt + WELT_COUNTDOWN_MS, random);
      }
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.results).toHaveLength(WELT_ROUNDS);
    expect(room.players.find((player) => player.id === host.id)?.score).toBe(5);
    expect(restartWelt(room, host.id, 50_000).phase).toBe("lobby");
  });
});

describe("Spielewelt: Reconnect und öffentliche Sicht", () => {
  it("behält Punkte und Bereitschaft beim Wiederkommen", () => {
    let room = started();
    room = answerWelt(room, host.id, room.reiz!.correctOptionId, 10, room.reiz!.shownAt + 200);
    room = settleWelt(room, room.phaseAt + 10);
    const rejoined = joinWelt(room, { ...host, name: "Nico" }, 4_000);
    expect(rejoined.players.find((player) => player.id === host.id)?.score).toBe(1);
    expect(() => joinWelt(rejoined, lukas, 4_000)).toThrow();
  });

  it("markiert stille Geräte als offline, ohne den Stand zu verlieren", () => {
    const room = started();
    const now = room.updatedAt + WELT_OFFLINE_MS + 1;
    const seen = publicWelt(room, "tv", now);
    expect(seen.players.every((player) => !player.online)).toBe(true);
    expect(seen.players.map((player) => player.score)).toEqual([0, 0]);
    const touched = touchWelt(room, host.id, now);
    expect(publicWelt(touched, "tv", now).players[0]?.online).toBe(true);
  });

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
});
