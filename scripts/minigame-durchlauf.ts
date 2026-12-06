/**
 * Spielt beide Minispiele je einmal mit zwei simulierten Spielern durch und
 * protokolliert Ankündigung, Eingaben, Rate-Limit, Auswertung und Punkte.
 * Aufruf: npx tsx scripts/minigame-durchlauf.ts
 */
import { createRoom, joinRoom, publicRoom, startRoom } from "../lib/games/engine";
import { advanceRallye, rallyeMinigameInput, rollRallye } from "../lib/games/rallye/logic";
import type { MinigameInput } from "../lib/games/rallye/minigames/framework";
import type { RallyeRoom } from "../lib/games/types";

const T0 = 1_800_000_000_000;
const dieThree = () => 0.34; // landet auf 3 → Minispielkachel

let room = createRoom("rallye", { id: "p:nico", name: "Nico", guest: false }, "7001", T0) as RallyeRoom;
room = joinRoom(room, { id: "p:selina", name: "Selina", guest: false }, T0) as RallyeRoom;
room = startRoom(room, "p:nico", T0, { rounds: 8 }) as RallyeRoom;

function play(
  minigameIndex: number,
  inputs: { playerId: string; at: number; input: MinigameInput }[],
): RallyeRoom {
  let current = room;
  current.positions["p:nico"] = 0;
  current.phase = "brett";
  current.turnIndex = 0;
  current.minigameIndex = minigameIndex;

  current = rollRallye(current, "p:nico", T0, dieThree);
  const announced = current;
  const start = announced.nextAt!;

  console.log(
    `\nAnkündigung: ${announced.minigame?.id} · ${start - T0} ms · „${announced.lastEvent}“`,
  );
  console.log(`TV sieht: ${publicRoom(announced, "tv", T0).rallye?.minigame?.auftrag}`);

  current = advanceRallye(announced, start);
  console.log(`Phase: ${current.phase} · Ende in ${current.minigame!.endsAt - start} ms`);

  for (const entry of inputs) {
    const before = current.minigame!.accepted + current.minigame!.rejected;
    try {
      current = rallyeMinigameInput(current, entry.playerId, entry.input, start + entry.at);
    } catch (error) {
      console.log(`  abgelehnt: ${(error as Error).message}`);
    }
    const after = current.minigame!.accepted + current.minigame!.rejected;
    if (after === before) console.log("  abgelehnt: Eingabe nicht verbucht");
  }

  const scores = current.minigame!;
  console.log(
    `Eingaben: angenommen ${scores.accepted}, verworfen ${scores.rejected} (Rate-Limit ${15}/s)`,
  );

  current = advanceRallye(current, start + (current.minigame!.endsAt - start));
  console.log(`Auswertung: ${current.minigameResult?.rows.map((r) => `${r.name} ${r.label}`).join(" · ")}`);
  console.log(`Punkte: ${Object.entries(current.points).map(([id, p]) => `${id}=${p}`).join(" ")}`);

  current = advanceRallye(current, current.nextAt!);
  console.log(
    `Zurück auf dem Brett: ${current.phase} · am Zug ${current.players[current.turnIndex].name}`,
  );
  return current;
}

// Schnelltippen: Nico tippt 3×/s, Selina 2×/s, dazu ein Doppelklick-Sturm.
const taps: { playerId: string; at: number; input: MinigameInput }[] = [];
for (let i = 0; i < 30; i += 1) taps.push({ playerId: "p:nico", at: 100 + i * 320, input: { kind: "tap" } });
for (let i = 0; i < 20; i += 1) taps.push({ playerId: "p:selina", at: 150 + i * 470, input: { kind: "tap" } });
for (let i = 0; i < 25; i += 1) taps.push({ playerId: "p:nico", at: 9_000 + i * 20, input: { kind: "tap" } });
room = play(0, taps);

// Wippe: Nico korrigiert im Rhythmus, Selina drückt dauerhaft nach rechts.
const nudges: { playerId: string; at: number; input: MinigameInput }[] = [];
for (let i = 0; i < 28; i += 1) {
  nudges.push({ playerId: "p:nico", at: 200 + i * 520, input: { kind: i % 2 === 0 ? "left" : "right" } });
}
for (let i = 0; i < 12; i += 1) {
  nudges.push({ playerId: "p:selina", at: 300 + i * 1_100, input: { kind: "right" } });
}
nudges.push({ playerId: "p:selina", at: 5_000, input: { kind: "tilt", value: 0.9 } });
room = play(1, nudges);

console.log(
  `\nEndstand: ${room.players.map((p) => `${p.name} ${room.points[p.id] ?? 0} P.`).join(" · ")}`,
);
