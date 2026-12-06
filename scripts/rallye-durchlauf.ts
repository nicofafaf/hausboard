/**
 * Spielt eine komplette Hausrallye zu dritt durch und protokolliert jeden Zug.
 * Aufruf: npx tsx scripts/rallye-durchlauf.ts
 *
 * Reine Engine, kein Server, keine Datenbank – derselbe Code, den die App nutzt.
 */
import { createRoom, joinRoom, publicRoom, ranking, startRoom } from "../lib/games/engine";
import { RALLYE_TILES, rollRallye } from "../lib/games/rallye/logic";
import type { RallyeRoom } from "../lib/games/types";

/** Kleiner, reproduzierbarer Generator statt Math.random. */
function lcg(seed: number): () => number {
  let state = seed % 2147483647;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

const random = lcg(7 * 11 * 13);
const now = 1_800_000_000_000;

let room = createRoom(
  "rallye",
  { id: "p:nico", name: "Nico", guest: false },
  "4271",
  now,
) as RallyeRoom;

for (const [index, name] of ["Selina", "Lukas"].entries()) {
  room = joinRoom(room, { id: `p:${index + 1}`, name, guest: false }, now) as RallyeRoom;
}

room = startRoom(room, "p:nico", now, { rounds: 8 }) as RallyeRoom;

console.log(`Hausrallye · Brett mit ${RALLYE_TILES.length} Kacheln · Raum ${room.code}`);
console.log(`Spieler: ${room.players.map((player) => player.name).join(", ")} · 8 Runden\n`);

let turn = 0;
while (!room.finished && turn < 300) {
  const player = room.players[room.turnIndex];
  const before = room.positions[player.id] ?? 0;
  room = rollRallye(room, player.id, now + turn * 1000, random);
  const after = room.positions[player.id] ?? 0;
  const landing = room.lastMove?.to ?? after;
  const tile = RALLYE_TILES[landing];
  const die = room.lastRoll?.die ?? 0;
  const points = room.players.map((row) => `${row.name.slice(0, 1)}:${room.points[row.id] ?? 0}`);
  console.log(
    [
      `R${room.roundsPlayed}`.padEnd(3),
      player.name.padEnd(7),
      `Wurf ${die}`,
      `${before}→${landing}`.padEnd(8),
      `${tile?.name ?? "?"} (${tile?.type ?? "?"})`,
      `| ${room.lastEvent}`,
      `| ${points.join(" ")}`,
    ].join(" "),
  );
  turn += 1;
}

const order = ranking(room);
console.log(`\nBeendet: ${room.finished} · Züge: ${turn} · Phase: ${publicRoom(room, "tv").phase}`);
order.forEach((row, index) => {
  console.log(`${index + 1}. ${row.name} – ${row.label}`);
});
console.log(`Sieger: ${room.winnerId ?? "keiner"}`);
