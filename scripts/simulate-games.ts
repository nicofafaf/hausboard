/**
 * Konsolen-Simulation der drei Spiele mit zwei Spielern.
 * Aufruf: npx tsx scripts/simulate-games.ts
 *
 * Nutzt dieselbe Engine wie der Server, ohne Timer und ohne Netz.
 */
import {
  advance,
  answerQuiz,
  answerWerQuestion,
  askWerQuestion,
  createRoom,
  guessWer,
  joinRoom,
  nextWerTerm,
  pressReaction,
  publicRoom,
  ranking,
  startRoom,
} from "../lib/games/engine";
import type { QuizRoom, ReactionRoom, Room, WerRoom } from "../lib/games/types";

const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
let now = 1_700_000_000_000;

function line(text = ""): void {
  console.log(text);
}

function quiz(): void {
  line("=== Haushalts-Quiz (2 Spieler) ===");
  let room = startRoom(joinRoom(createRoom("quiz", nico, "1001", now), selina, now + 1), nico.id, now + 2) as QuizRoom;
  for (let index = 0; index < room.questions.length; index += 1) {
    const question = room.questions[room.index];
    const correct = question.correct;
    const selinaChoice = index % 3 === 0 ? (correct + 1) % 4 : correct;
    room = answerQuiz(room, nico.id, correct, now + 100) as QuizRoom;
    room = answerQuiz(room, selina.id, selinaChoice, now + 300) as QuizRoom;
    line(
      `F${index + 1}: ${question.question} → Nico ${question.answers[correct]} (+${room.lastPoints[nico.id] ?? 0}), Selina ${question.answers[selinaChoice]} (+${room.lastPoints[selina.id] ?? 0})`,
    );
    room = advance(room, now + 7000) as QuizRoom;
    now += 7000;
  }
  line(`Ergebnis: ${ranking(room).map((row) => `${row.name} ${row.label}`).join(" · ")}`);
  line();
}

function reaction(): void {
  line("=== Reaktionsduell (2 Spieler) ===");
  let room = startRoom(joinRoom(createRoom("reaktion", nico, "2002", now), selina, now + 1), nico.id, now + 2) as ReactionRoom;
  for (let round = 1; round <= room.totalRounds; round += 1) {
    if (round === 3) {
      // Noch in der Wartezeit: Druck vor dem Signal.
      room = pressReaction(room, selina.id, room.phaseAt + 200) as ReactionRoom;
      line(`R${round}: Selina drückt vor dem Signal → ${room.log.at(-1)?.text ?? "–"}`);
    } else {
      room = advance(room, room.nextAt!) as ReactionRoom;
      const goAt = room.goAt!;
      const nicoAt = goAt + 140 + round * 10;
      const selinaAt = goAt + 240 + round * 10;
      room = pressReaction(room, nico.id, nicoAt) as ReactionRoom;
      room = pressReaction(room, selina.id, selinaAt) as ReactionRoom;
      line(`R${round}: Nico ${nicoAt - goAt} ms vor Selina (${selinaAt - goAt} ms) → Sieg ${room.roundWinnerId === nico.id ? "Nico" : "Selina"}, zweiter Druck zählt nicht`);
    }
    room = advance(room, room.nextAt!) as ReactionRoom;
  }
  line(`Ergebnis: ${ranking(room).map((row) => `${row.name} ${row.label}`).join(" · ")}`);
  line(`Öffentliche Sicht ohne Startzeit: nextAt=${publicRoom(room, "play").nextAt}`);
  line();
}

function wer(): void {
  line("=== Wer bin ich? (2 Spieler) ===");
  let room = startRoom(joinRoom(createRoom("werbinich", nico, "3003", now), selina, now + 1), nico.id, now + 2) as WerRoom;
  for (let term = 0; term < room.totalRounds; term += 1) {
    const guesserId = room.guesserId!;
    const guesser = room.players.find((player) => player.id === guesserId)!;
    const other = room.players.find((player) => player.id !== guesserId)!;
    const secret = room.term!.term;
    line(`B${term + 1}: ${guesser.name} ratet (TV zeigt „${secret}“), ${other.name} antwortet`);
    let next: Room = askWerQuestion(room, guesserId, "Ist es eine Sache?", now + 1);
    next = answerWerQuestion(next, other.id, term % 2 === 0 ? "ja" : "nein", now + 2);
    line(`   Frage: Ist es eine Sache? → ${(next as WerRoom).questions.at(-1)?.answer}`);
    if (term === 0) {
      next = guessWer(next, guesserId, "Ein ganz anderer Begriff", now + 3);
      line(`   Fehlversuch notiert (${(next as WerRoom).guesses.length})`);
    }
    next = guessWer(next, guesserId, secret, now + 4);
    line(`   Tipp „${secret}“ → ${(next as WerRoom).solved ? "gelöst" : "daneben"}`);
    room = nextWerTerm(next, nico.id, now + 5) as WerRoom;
    now += 10;
  }
  line(`Ergebnis: ${room.solvedCount} von ${room.totalRounds} Begriffen · ${ranking(room)[0].label}`);
  line();
}

quiz();
reaction();
wer();
line("Simulation beendet. Keine Spielpunkte in der Haushaltswertung, keine Historie.");
