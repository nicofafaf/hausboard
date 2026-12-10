/**
 * Proberunde: echte Übungsrunde am TV, Ansage sichtbar, danach „überspringen“
 * und die echte Runde. Prüft, dass Taler, Wertung und Album unberührt bleiben.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const post = async (path, body) =>
  (await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();

const { code } = await post("/api/dev/schleuse", { op: "aufbau", practice: true });
const before = await (await fetch(`${BASE}/api/spiele/${code}/state?view=tv`)).json();
const practiceGame = before.familieparty.minigame;
console.log("Status:", practiceGame.status, "· Übung:", practiceGame.practice !== null, "· Titel:", practiceGame.title);
const coinsBefore = { ...before.familieparty.coins };
const albumBefore = before.familieparty.album.length;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`${BASE}/spiele/familieparty/${code}/tv`, { waitUntil: "domcontentloaded" });
await page.getByText("Proberunde – zählt nicht").first().waitFor({ timeout: 20_000 });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
for (const [index, player] of ["p:sim-1", "p:sim-2", "p:sim-3", "p:sim-4"].entries()) {
  await sleep(index * 250);
  await post("/api/dev/schleuse", { op: "eingabe", code, playerId: player, action: "hold" });
}
await sleep(1_700);
await Promise.all(
  ["p:sim-1", "p:sim-2", "p:sim-3", "p:sim-4"].map((playerId) =>
    post("/api/dev/schleuse", { op: "eingabe", code, playerId, action: "release" }),
  ),
);
await sleep(300);
await page.screenshot({ path: "docs/screenshots/schleuse-horkheim-proberunde-1280x720.png" });
const text = await page.getByText("Proberunde – zählt nicht").first().innerText();
console.log("TV-Ansage:", text, "· Skip-Knopf:", await page.getByRole("button", { name: "Übung überspringen" }).count());

await post("/api/dev/schleuse", { op: "praxis-weiter", code });
await sleep(300);
const after = await (await fetch(`${BASE}/api/spiele/${code}/state?view=tv`)).json();
const game = after.familieparty.minigame;
console.log("Nach dem Überspringen:", game?.status, "· echte Runde:", game?.practice === null || game?.practice === false);
console.log("Taler gleich:", JSON.stringify(coinsBefore) === JSON.stringify(after.familieparty.coins));
console.log("Album unverändert:", after.familieparty.album.length === albumBefore, "· Wertung leer:", Object.keys(game?.result?.ranking ?? {}).length === 0);
await browser.close();
