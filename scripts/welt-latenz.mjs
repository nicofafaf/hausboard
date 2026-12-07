#!/usr/bin/env node
/**
 * Latenzmessung der Spielewelt mit zwei simulierten Handys.
 *
 * Beide Clients fragen gleichzeitig denselben Ping-Endpunkt ab, den auch das
 * Spiel benutzt (`/api/welt/<code>/ping`), und messen die Rundlaufzeit selbst.
 * Das ist die reine Netzwerkstrecke; die Spielzeit (Reiz → Antwort) misst der
 * Server zusätzlich selbst.
 *
 * Aufruf:
 *   node scripts/welt-latenz.mjs --url http://127.0.0.1:3000 --code 1234
 *   node scripts/welt-latenz.mjs --url https://… --code 1234 --pings 60
 */

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const base = arg("url", "http://127.0.0.1:3000").replace(/\/$/, "");
const code = arg("code", "").replace(/\D/g, "").slice(0, 4);
const pings = Math.max(5, Number(arg("pings", "40")));
const clients = Math.max(2, Number(arg("clients", "2")));

if (code.length !== 4) {
  console.error("Bitte einen vierstelligen Raumcode angeben: --code 1234");
  process.exit(1);
}

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (fraction) => sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))];
  return {
    n: values.length,
    min: Math.round(sorted[0]),
    median: Math.round(at(0.5)),
    p95: Math.round(at(0.95)),
    max: Math.round(sorted[sorted.length - 1]),
  };
}

async function ping() {
  const started = performance.now();
  const response = await fetch(`${base}/api/welt/${code}/ping?t=${Date.now()}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  await response.json();
  return performance.now() - started;
}

async function runClient(name) {
  const samples = [];
  for (let index = 0; index < pings; index += 1) {
    try {
      const value = await ping();
      if (index >= 3) samples.push(value); // kurze Aufwärmphase
    } catch (error) {
      console.error(`${name}: ${error instanceof Error ? error.message : error}`);
      process.exit(1);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return { name, samples };
}

const results = await Promise.all(
  Array.from({ length: clients }, (_, index) => runClient(`Client ${index + 1}`)),
);

console.log(`Spielewelt-Latenz · ${base} · Raum ${code} · ${clients} Clients · ${pings} Pings`);
let all = [];
for (const client of results) {
  const value = stats(client.samples);
  all = all.concat(client.samples);
  console.log(
    `${client.name}: Median ${value.median} ms · p95 ${value.p95} ms · min ${value.min} · max ${value.max} (n=${value.n})`,
  );
}
const total = stats(all);
console.log(
  `Zusammen: Median ${total.median} ms · p95 ${total.p95} ms · min ${total.min} · max ${total.max} (n=${total.n})`,
);
if (total.p95 > 120) {
  console.log("Hinweis: p95 über dem Ziel von 120 ms – Netz prüfen.");
}
