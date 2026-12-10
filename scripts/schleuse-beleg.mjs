/**
 * Belegrunde: vier simulierte Personen spielen „Schleusen-Wärter“ über die
 * echten HTTP-Routen (Aufbau, Eingabe, TV-Zustand). Kein Browserspiel, keine
 * Attrappe: Der Raum lebt im laufenden Next-Server, Eingaben laufen durch
 * inputFamiliePartyMinigame, die Wertung durch resolveFamiliePartyMinigame.
 *
 * Start: npm run dev (anderes Terminal), dann `node scripts/schleuse-beleg.mjs`.
 */
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function post(path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function state(code, view = "tv", player = "") {
  const url = `${BASE}/api/spiele/${code}/state?view=${view}${player ? `&player=${player}` : ""}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`state: ${response.status}`);
  return response.json();
}

function fillAt(t, playAt, phase) {
  let fill = 0;
  let cursor = playAt;
  const base = 19;
  const swing = 0.3;
  const period = 1700;
  while (cursor < t) {
    const step = Math.min(60, t - cursor);
    const mid = cursor + step / 2;
    const elapsed = Math.max(0, mid - playAt);
    const rate = base * (1 + swing * Math.sin((elapsed / period) * Math.PI * 2 + phase)) * (elapsed > 30_000 ? 1.12 : 1);
    fill = Math.min(110, fill + (rate * step) / 1000);
    cursor += step;
  }
  return fill;
}

function releaseOffset(start, target, phase) {
  // Ab dem eigenen Druckbeginn rechnen, nicht ab Rundenstart.
  for (let t = start; t <= start + 20_000; t += 10) {
    if (fillAt(t, start, phase) >= target) return t;
  }
  return start + 20_000;
}

const { code, players } = await post("/api/dev/schleuse", { op: "aufbau" });
const first = await state(code);
const game = first.familieparty.minigame;
const playAt = game.countdownEndsAt;
const endsAt = game.endsAt;
const phase = 0.37 * Math.PI * 2;

console.log(`Raum ${code} · ${players.map((player) => player.name).join(", ")} · Ende in ${Math.round((endsAt - Date.now()) / 1000)} s`);

const targets = [
  ["p:sim-1", 64.2],
  ["p:sim-2", 66.8],
  ["p:sim-3", 56.0],
  ["p:sim-4", 90.0],
];

const holds = [];
for (const [playerId, target] of targets) {
  const start = playAt + (playerId === "p:sim-1" ? 300 : 500);
  const release = releaseOffset(start, target, phase);
  holds.push(
    (async () => {
      await sleep(Math.max(0, start - Date.now()));
      await post("/api/dev/schleuse", { op: "eingabe", code, playerId, action: "hold" });
      await sleep(Math.max(0, release - Date.now()));
      await post("/api/dev/schleuse", { op: "eingabe", code, playerId, action: "release" });
      const check = await state(code);
      const chamber = check.familieparty.minigame.tv.sluice.chambers.find((entry) => entry.playerId === playerId);
      console.log(`  ${chamber.name}: ${chamber.fill} cm (Ziel ${target})`);
    })(),
  );
}

await Promise.all(holds);
await sleep(Math.max(0, endsAt - Date.now()) + 600);

const result = await state(code);
const minigame = result.familieparty.minigame;
if (!minigame || minigame.status !== "ergebnis") {
  console.error("Kein Ergebnis:", minigame?.status);
  process.exit(1);
}

const tv = minigame.tv.sluice;
console.log("\nAuswertung:");
for (const chamber of [...tv.chambers].sort((a, b) => a.rank - b.rank)) {
  console.log(`  ${chamber.rank}. ${chamber.name}: ${chamber.fill} cm · ${chamber.deviation} cm daneben · +${chamber.award} Punkte`);
}
console.log(`  Gewinner: ${minigame.result.ranking.map((row) => row.name).join(", ")}`);
console.log(`  Auflösung: ${tv.solution}`);
console.log(`  Trost: ${tv.chambers.filter((chamber) => chamber.rank === tv.chambers.length).map((chamber) => `${chamber.name} +${chamber.award}`).join(", ")}`);
console.log(`  Phasen: countdown 3 s · Aufgabe ${Math.round((endsAt - playAt) / 1000)} s · Auswertung 5 s`);
