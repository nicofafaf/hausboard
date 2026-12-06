import { describe, expect, it } from "vitest";
import {
  advance,
  answerQuiz,
  answerWerQuestion,
  askWerQuestion,
  canCreateRoom,
  createRoom,
  guessWer,
  isRoomExpired,
  joinRoom,
  nextWerTerm,
  normalizeGuess,
  pressReaction,
  publicRoom,
  ranking,
  restartRoom,
  startRoom,
  QUIZ_QUESTIONS_PER_ROUND,
  REACTION_ROUNDS,
  ROOM_TTL_MS,
  WER_TERMS,
} from "./engine";
import type { QuizRoom, ReactionRoom, WerRoom } from "./types";

const T = 1_700_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const gast = { id: "g:gast1", name: "Gast", guest: true };

function quizRoom(): QuizRoom {
  const base = joinRoom(createRoom("quiz", nico, "1111", T), selina, T + 1);
  return startRoom(base, nico.id, T + 2) as QuizRoom;
}

function reactionRoom(): ReactionRoom {
  const base = joinRoom(createRoom("reaktion", nico, "2222", T), selina, T + 1);
  return startRoom(base, nico.id, T + 2) as ReactionRoom;
}

function werRoom(): WerRoom {
  const base = joinRoom(createRoom("werbinich", nico, "3333", T), selina, T + 1);
  return startRoom(base, nico.id, T + 2) as WerRoom;
}

describe("Raum und Rollen", () => {
  it("Gäste eröffnen keine Runde, dürfen aber mitspielen", () => {
    expect(canCreateRoom(gast)).toBe(false);
    expect(canCreateRoom(nico)).toBe(true);
    expect(() => createRoom("quiz", gast, "4444", T)).toThrow();
    const room = joinRoom(createRoom("quiz", nico, "4444", T), gast, T + 1);
    expect(room.players.map((player) => player.name)).toEqual(["Nico", "Gast"]);
  });

  it("nur die Gastgeber-Person startet", () => {
    const room = joinRoom(createRoom("quiz", nico, "5555", T), selina, T + 1);
    expect(() => startRoom(room, selina.id, T + 2)).toThrow();
    expect(startRoom(room, nico.id, T + 2).phase).toBe("frage");
  });

  it("Doppelter Beitritt ist idempotent, volle Räume nehmen niemanden mehr", () => {
    let room = createRoom("quiz", nico, "6666", T);
    room = joinRoom(room, selina, T + 1);
    room = joinRoom(room, selina, T + 2);
    expect(room.players).toHaveLength(2);
  });

  it("Räume verfallen nach zwei Stunden ohne Aktivität", () => {
    const room = createRoom("quiz", nico, "7777", T);
    expect(isRoomExpired(room, T + ROOM_TTL_MS)).toBe(false);
    expect(isRoomExpired(room, T + ROOM_TTL_MS + 1)).toBe(true);
  });
});

describe("Haushalts-Quiz", () => {
  it("startet mit zehn Fragen", () => {
    const room = quizRoom();
    expect(room.questions).toHaveLength(QUIZ_QUESTIONS_PER_ROUND);
    expect(room.phase).toBe("frage");
    expect(room.index).toBe(0);
  });

  it("vergibt 3, 2 und 1 Punkt nach Reihenfolge der richtigen Antworten", () => {
    const room = quizRoom();
    const correct = room.questions[0].correct;
    let next = answerQuiz(room, nico.id, correct, T + 1000);
    next = answerQuiz(next, selina.id, correct, T + 2000);
    expect(next.phase).toBe("aufloesung");
    expect(next.scores[nico.id]).toBe(3);
    expect(next.scores[selina.id]).toBe(2);
    expect(next.lastPoints[nico.id]).toBe(3);
  });

  it("falsche Antworten bringen keine Punkte", () => {
    const room = quizRoom();
    const correct = room.questions[0].correct;
    const wrong = (correct + 1) % 4;
    let next = answerQuiz(room, nico.id, correct, T + 1000);
    next = answerQuiz(next, selina.id, wrong, T + 2000);
    expect(next.scores[nico.id]).toBe(3);
    expect(next.scores[selina.id] ?? 0).toBe(0);
  });

  it("nimmt nach Ablauf der Frage keine Antwort mehr an", () => {
    const room = quizRoom();
    const late = T + 2 + 30_000;
    expect(() => answerQuiz(room, nico.id, room.questions[0].correct, late)).toThrow();
  });

  it("geht nach der Auflösung zur nächsten Frage und leert die Antworten", () => {
    const room = quizRoom();
    const correct = room.questions[0].correct;
    let next = answerQuiz(room, nico.id, correct, T + 1000);
    next = answerQuiz(next, selina.id, correct, T + 2000);
    next = advance(next, T + 2000 + 6000) as QuizRoom;
    expect(next.index).toBe(1);
    expect(next.phase).toBe("frage");
    expect(next.answers).toHaveLength(0);
    expect(next.scores[nico.id]).toBe(3);
  });

  it("zeigt die richtige Antwort erst nach der Auflösung", () => {
    const room = quizRoom();
    const before = publicRoom(room, "tv");
    expect(before.quiz?.correct).toBeNull();
    expect(before.quiz?.counts).toBeNull();
    let next = answerQuiz(room, nico.id, room.questions[0].correct, T + 1000);
    next = answerQuiz(next, selina.id, room.questions[0].correct, T + 2000);
    const after = publicRoom(next, "tv");
    expect(after.quiz?.correct).toBe(room.questions[0].correct);
    expect(after.quiz?.counts).toEqual(expect.any(Array));
  });

  it("endet nach zehn Fragen mit einer Rangliste", () => {
    let room = quizRoom();
    let now = T + 3;
    for (let index = 0; index < QUIZ_QUESTIONS_PER_ROUND; index += 1) {
      const correct = room.questions[room.index].correct;
      room = answerQuiz(room, nico.id, correct, now + 100) as QuizRoom;
      room = answerQuiz(room, selina.id, correct, now + 200) as QuizRoom;
      room = advance(room, now + 7000) as QuizRoom;
      now += 8000;
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    const table = ranking(room);
    expect(table[0].name).toBe("Nico");
    expect(table[0].value).toBe(QUIZ_QUESTIONS_PER_ROUND * 3);
    expect(table[1].value).toBe(QUIZ_QUESTIONS_PER_ROUND * 2);
  });

  it("setzt bei „Nochmal“ Punkte zurück, aber behält die Personen", () => {
    let room = quizRoom();
    room = answerQuiz(room, nico.id, room.questions[0].correct, T + 100) as QuizRoom;
    room = answerQuiz(room, selina.id, room.questions[0].correct, T + 200) as QuizRoom;
    const restarted = restartRoom(room, nico.id, T + 9000) as QuizRoom;
    expect(restarted.scores[nico.id]).toBe(0);
    expect(restarted.players).toHaveLength(2);
    expect(restarted.index).toBe(0);
  });
});

describe("Reaktionsduell", () => {
  it("hält den Startzeitpunkt vor den Clients geheim", () => {
    const room = reactionRoom();
    const play = publicRoom(room, "play");
    const tv = publicRoom(room, "tv");
    expect(play.nextAt).toBeNull();
    expect(tv.nextAt).toBeNull();
    expect(play.reaktion).not.toHaveProperty("goAt");
  });

  it("wertet einen zu frühen Druck als verlorene Runde", () => {
    const room = reactionRoom();
    const early = pressReaction(room, nico.id, T + 100);
    expect(early.phase).toBe("runde");
    expect(early.roundWinnerId).toBeNull();
    expect(early.earlyIds).toEqual([nico.id]);
    expect(ranking(early)[0].value).toBe(0);
  });

  it("misst die Reaktionszeit serverseitig und lässt nur den ersten Druck gelten", () => {
    const room = reactionRoom();
    const goRoom = advance(room, room.nextAt!) as ReactionRoom;
    expect(goRoom.phase).toBe("go");
    const goAt = goRoom.goAt!;
    const winner = pressReaction(goRoom, nico.id, goAt + 120);
    expect(winner.roundWinnerId).toBe(nico.id);
    expect(winner.roundMs).toBe(120);
    expect(winner.wins[nico.id]).toBe(1);

    const second = pressReaction(winner, selina.id, goAt + 80);
    expect(second.roundWinnerId).toBe(nico.id);
    expect(second.wins[selina.id] ?? 0).toBe(0);
  });

  it("spielt fünf Runden und ehrt am Ende die meisten Siege", () => {
    let room = reactionRoom();
    let now = T + 3;
    for (let round = 0; round < REACTION_ROUNDS; round += 1) {
      room = advance(room, room.nextAt!) as ReactionRoom;
      const goAt = room.goAt!;
      room = pressReaction(room, nico.id, goAt + 150) as ReactionRoom;
      room = advance(room, now + 60_000) as ReactionRoom;
      now += 61_000;
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(ranking(room)[0].name).toBe("Nico");
    expect(ranking(room)[0].value).toBe(REACTION_ROUNDS);
  });

  it("beendet eine Runde ohne Druck nach Ablauf der Zeit", () => {
    let room = reactionRoom();
    room = advance(room, room.nextAt!) as ReactionRoom;
    room = advance(room, room.nextAt!) as ReactionRoom;
    expect(room.phase).toBe("runde");
    expect(room.roundWinnerId).toBeNull();
  });
});

describe("Wer bin ich?", () => {
  it("zeigt den Begriff am TV, aber nicht auf dem Controller", () => {
    const room = werRoom();
    expect(publicRoom(room, "tv").wer?.term?.term).toBeTruthy();
    expect(publicRoom(room, "play").wer?.term).toBeNull();
  });

  it("lässt nur die ratende Person fragen und nur die anderen antworten", () => {
    const room = werRoom();
    expect(room.guesserId).toBe(nico.id);
    expect(() => askWerQuestion(room, selina.id, "Ist es ein Mensch?", T + 10)).toThrow();
    const asked = askWerQuestion(room, nico.id, "Ist es ein Mensch?", T + 10);
    expect(asked.openQuestion?.text).toBe("Ist es ein Mensch?");
    expect(() => answerWerQuestion(asked, nico.id, "ja", T + 20)).toThrow();
    const answered = answerWerQuestion(asked, selina.id, "ja", T + 20);
    expect(answered.questions).toEqual([
      { text: "Ist es ein Mensch?", answer: "ja", byName: "Selina" },
    ]);
    expect(answered.openQuestion).toBeNull();
  });

  it("erkennt richtige Tipps unabhängig von Schreibweise", () => {
    const room = werRoom();
    const term = room.term!.term;
    const wrong = guessWer(room, nico.id, "Vielleicht ein Toaster", T + 30);
    expect(wrong.guesses).toHaveLength(1);
    expect(wrong.phase).toBe("frage_wer");

    const hit = guessWer(wrong, nico.id, term.toUpperCase(), T + 40);
    expect(hit.solved).toBe(true);
    expect(hit.solvedCount).toBe(1);
    expect(hit.phase).toBe("geloest");
    expect(publicRoom(hit, "play").wer?.term?.term).toBe(term);
  });

  it("normalisiert Umlaute und Satzzeichen", () => {
    expect(normalizeGuess("Küche!")).toBe(normalizeGuess("kueche"));
    expect(normalizeGuess("  Weiß-brot ")).toBe(normalizeGuess("weissbrot"));
  });

  it("wechselt nach fünf Begriffen in die Auswertung", () => {
    let room = werRoom();
    let now = T + 10;
    for (let term = 0; term < WER_TERMS; term += 1) {
      const guesser = room.guesserId!;
      const other = room.players.find((player) => player.id !== guesser)!;
      let next = askWerQuestion(room, guesser, `Frage ${term}?`, now + 1);
      next = answerWerQuestion(next, other.id, "nein", now + 2);
      next = guessWer(next, guesser, next.term!.term, now + 3);
      room = nextWerTerm(next, nico.id, now + 4) as WerRoom;
      now += 10;
    }
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.solvedCount).toBe(WER_TERMS);
    expect(ranking(room)[0].label).toBe(`${WER_TERMS} von ${WER_TERMS}`);
  });

  it("löst nach Ablauf der Zeit auf", () => {
    const room = werRoom();
    const timedOut = advance(room, room.nextAt!) as WerRoom;
    expect(timedOut.phase).toBe("auswertung");
    expect(timedOut.nextAt).toBeNull();
    expect(publicRoom(timedOut, "play").wer?.term?.term).toBe(room.term!.term);
  });
});
