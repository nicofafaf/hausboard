/**
 * Beleg am Bildschirm: echte Räume, echte Eingaben über die echten Routen.
 * Raum A: Szene während des Spiels, Überlauf und fps bei 1280 und 1920.
 * Raum B: Auswertung mit Messing-Krone bei beiden Größen.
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

async function state(code) {
  const response = await fetch(`${BASE}/api/spiele/${code}/state?view=tv`);
  if (!response.ok) throw new Error(`state: ${response.status}`);
  return response.json();
}

async function fpsFor(page, label) {
  const value = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const step = (now) => {
          frames += 1;
          if (now - start < 3_000) requestAnimationFrame(step);
          else resolve(Math.round((frames / (now - start)) * 10_000) / 10);
        };
        requestAnimationFrame(step);
      }),
  );
  console.log(`fps ${label}:`, value);
  return value;
}

async function dose(code, players, desired) {
  for (const player of players) {
    const current = await state(code);
    const chamber = current.familieparty.minigame.tv.sluice.chambers.find(
      (entry) => entry.playerId === player.id,
    );
    if (!chamber || chamber.spilled) continue;
    const seconds = Math.max(0.12, (desired[player.id] - chamber.fill) / 18.5 - 0.14);
    await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "hold" });
    await sleep(seconds * 1000);
    await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "release" });
    await sleep(120);
  }
}

const browser = await chromium.launch();

/* ---------- Raum A: Szene, Überlauf, fps ---------- */
{
  const { code, players } = await post("/api/dev/schleuse", { op: "aufbau" });
  console.log("Raum A", code, players.map((player) => player.name).join(", "));

  const tv1280 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const tv1920 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const page of [tv1280, tv1920]) {
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.goto(`${BASE}/spiele/familieparty/${code}/tv`, { waitUntil: "domcontentloaded" });
    await page.getByText("Schleusen-Wärter").first().waitFor({ timeout: 30_000 });
  }
  await sleep(4_200); // Countdown vorbei

  await Promise.all(
    players.map(async (player, index) => {
      await sleep(index * 450);
      await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "hold" });
    }),
  );
  await sleep(2_050);
  await tv1280.screenshot({ path: "docs/screenshots/schleuse-horkheim-tv-1280x720.png" });
  await tv1920.screenshot({ path: "docs/screenshots/schleuse-horkheim-tv-1920x1080.png" });

  const fps1280 = await fpsFor(tv1280, "1280x720");
  const fps1920 = await fpsFor(tv1920, "1920x1080");
  console.log(`fps-Paar: ${fps1280} / ${fps1920}`);

  // Alle vier laufen jetzt über: Wasser bis zur Kante und darüber.
  await tv1280.locator('li[data-spilled="true"]').first().waitFor({ timeout: 20_000 });
  await sleep(400);
  await tv1280.screenshot({ path: "docs/screenshots/schleuse-horkheim-ueberlauf-1280x720.png" });
  await tv1920.screenshot({ path: "docs/screenshots/schleuse-horkheim-ueberlauf-1920x1080.png" });

  const spilled = await tv1280.locator('li[data-spilled="true"]').count();
  console.log("Kammern über der Kante:", spilled);

  await Promise.all(
    players.map((player) => post("/api/dev/schleuse", { op: "eingabe", code, playerId: player.id, action: "release" })),
  );
  await tv1280.close();
  await tv1920.close();
}

/* ---------- Raum B: Auswertung mit Krone ---------- */
{
  const { code, players } = await post("/api/dev/schleuse", { op: "aufbau" });
  console.log("Raum B", code, players.map((player) => player.name).join(", "));

  const tv1280 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const tv1920 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const page of [tv1280, tv1920]) {
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.goto(`${BASE}/spiele/familieparty/${code}/tv`, { waitUntil: "domcontentloaded" });
    await page.getByText("Schleusen-Wärter").first().waitFor({ timeout: 30_000 });
  }
  await sleep(4_200);

  await dose(code, players, { "p:sim-1": 63.3, "p:sim-2": 64.15, "p:sim-3": 61.0, "p:sim-4": 74.0 });
  const near = await state(code);
  console.log(
    "Pegel:",
    near.familieparty.minigame.tv.sluice.chambers
      .map((chamber) => `${chamber.name} ${chamber.fill}`)
      .join(" · "),
  );

  await tv1920.getByText(/Trostpunkte \+2/).first().waitFor({ timeout: 60_000 });
  await tv1280.screenshot({ path: "docs/screenshots/schleuse-horkheim-result-1280x720.png" });
  await tv1920.screenshot({ path: "docs/screenshots/schleuse-horkheim-result-1920x1080.png" });

  const result = await tv1280.locator("section").filter({ hasText: "Schleusen-Wärter" }).last().innerText();
  console.log(result.replace(/\n+/g, " · ").slice(0, 600));
  await tv1280.close();
  await tv1920.close();
}

await browser.close();
