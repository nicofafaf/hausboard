/**
 * Beleg am Bildschirm: ein echter Raum, vier echte Eingaben, TV in zwei
 * Größen und der Handy-Controller bei 390 × 844. Misst die fps am TV.
 */
import { chromium } from "playwright";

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

const { code, players } = await post("/api/dev/schleuse", { op: "aufbau" });
console.log("Raum", code, players.map((player) => player.name).join(", "));

const browser = await chromium.launch();
const tv1280 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const tv1920 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const pad = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

await tv1280.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await tv1920.addStyleTag({ content: "nextjs-portal{display:none!important}" });

const tvUrl = `${BASE}/spiele/familieparty/${code}/tv`;
await tv1280.goto(tvUrl, { waitUntil: "domcontentloaded" });
await tv1920.goto(tvUrl, { waitUntil: "domcontentloaded" });
await tv1280.getByText("Schleusen-Wärter").first().waitFor({ timeout: 20_000 });
await tv1920.getByText("Schleusen-Wärter").first().waitFor({ timeout: 20_000 });

// Kurz alle vier drücken: unterschiedliche Pegel, dann sofort loslassen.
await Promise.all(
  players.map(async (player, index) => {
    await sleep(index * 250);
    await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "hold" });
  }),
);
await sleep(1_500);
await Promise.all(
  players.map((player) => post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "release" })),
);

await tv1280.screenshot({ path: "docs/screenshots/schleuse-horkheim-tv-1280x720.png" });
await tv1920.screenshot({ path: "docs/screenshots/schleuse-horkheim-tv-1920x1080.png" });

await pad.goto(`${BASE}/dev/schleuse-horkheim/pad?code=${code}&player=p:sim-3`, { waitUntil: "domcontentloaded" });
await pad.getByText("Schleusen-Wärter").first().waitFor({ timeout: 20_000 });
await pad.waitForFunction(
  () => {
    const meter = document.querySelector('[role="meter"]');
    return meter !== null && Number(meter.getAttribute("aria-valuenow")) > 0;
  },
  { timeout: 15_000 },
);
await sleep(400);
await pad.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await pad.screenshot({ path: "docs/screenshots/schleuse-horkheim-pad-390x844.png" });

// Zweite Dosierung: jede Person landet anders nah an der Marke.
const current = await (await fetch(`${BASE}/api/spiele/${code}/state?view=tv`)).json();
const chambers = current.familieparty.minigame.tv.sluice.chambers;
const desired = { "p:sim-1": 63.6, "p:sim-2": 66.4, "p:sim-3": 58.2, "p:sim-4": 76.0 };
await Promise.all(
  players.map(async (player) => {
    const chamber = chambers.find((entry) => entry.playerId === player.id);
    if (!chamber || chamber.spilled) return;
    // 0,16 s für den Weg des Loslassens wieder abziehen.
    const seconds = Math.max(0.18, (desired[player.id] - chamber.fill) / 18.5 - 0.16);
    await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "hold" });
    await sleep(seconds * 1000);
    await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "release" });
  }),
);

// fps: vier Sekunden Bildtakt am 1920er TV, während die Szene läuft.
const fps = await tv1920.evaluate(
  () =>
    new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      const step = (now) => {
        frames += 1;
        if (now - start < 4_000) requestAnimationFrame(step);
        else resolve(Math.round((frames / (now - start)) * 10_000) / 10);
      };
      requestAnimationFrame(step);
    }),
);
console.log("fps 1920x1080:", fps);

// Warten, bis die 5-Sekunden-Auswertung steht.
await tv1920.getByText("Trostpunkte +2").first().waitFor({ timeout: 60_000 });
await tv1920.screenshot({ path: "docs/screenshots/schleuse-horkheim-result-1920x1080.png" });
await tv1280.screenshot({ path: "docs/screenshots/schleuse-horkheim-result-1280x720.png" });
const resultText = await tv1280.locator("section").filter({ hasText: "Schleusen-Wärter" }).last().innerText();
console.log(resultText.replace(/\n+/g, " · ").slice(0, 700));

await browser.close();
