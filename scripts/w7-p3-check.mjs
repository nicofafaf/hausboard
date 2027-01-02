#!/usr/bin/env node
/**
 * Welle W7 P3 – Tausch- und Urlaubsprobe im Browser.
 *
 * Prüft:
 *  1. Seed-Prüfdaten sind im Prüf-Harness automatisch aktiv (Harness-Schalter,
 *     Testfoto, feste IDs).
 *  2. Einkaufen: vier Prüf-Artikel stehen am Handy auf der Liste.
 *  3. Tausch bestätigen: Nico bestätigt, Selina nimmt an → Zuständigkeit
 *     wandert, Status ACCEPTED, Chronik-Eintrag „Tausch".
 *  4. Urlaub am TV: Lukas steht als „im Urlaub" in der Diashow, Selinas
 *     Testfoto ist in der Foto-Reihe sichtbar.
 *  5. Einkauf live: Abhaken am Handy erscheint in unter 2 s am TV.
 *
 * Aufruf: node scripts/w7-p3-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { PrismaClient } from "@prisma/client";

const ROOT = process.cwd();
const results = [];
let failed = 0;

function ok(name, detail = "") {
  results.push({ ok: true, name, detail });
  console.log(`OK   ${name}${detail ? ` — ${detail}` : ""}`);
}
function fail(name, detail = "") {
  failed += 1;
  results.push({ ok: false, name, detail });
  console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
}
function check(name, cond, detail = "") {
  if (cond) ok(name, detail);
  else fail(name, detail);
}

// ---------- A: statiche Prüfungen ----------
{
  const envFile = fs.readFileSync(path.join(ROOT, "scripts/lib/tv-check-env.mjs"), "utf8");
  check("Harness setzt Seed-Prüfdaten", /HAUSBOARD_SEED_PRUEFDATEN:\s*"1"/.test(envFile), "runDbPrepare");
  const seedFile = fs.readFileSync(path.join(ROOT, "lib/seed/pruefdaten.ts"), "utf8");
  check("Testfoto in der Palette", /data:image\/png;base64,/.test(seedFile) && /PRUEF_FOTO_PERSON_ID\s*=\s*"selina"/.test(seedFile));
  check("Feste Tausch-ID", /PRUEF_TASK_HANDOVER_ID\s*=\s*"seed-tausch-nico-selina"/.test(seedFile));
  const vit = spawnSync("npx", ["vitest", "run", "lib/seed/pruefdaten.test.ts"], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120000,
  });
  check("Vitest Prüfdaten", vit.status === 0, vit.status === 0 ? "grün" : (vit.stdout + vit.stderr).split("\n").slice(-4).join(" | "));
}

// ---------- B: Browser-Probe ----------
const { base, states, env, cleanup } = await startTvCheck({
  stateSpecs: { W7_ADMIN: "admin", W7_SELINA: "selina", W7_TV: "tv" },
});
const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

const handyOptions = (state) => ({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  storageState: state,
});
const skipWelcome = async (ctx) => {
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // egal
    }
  });
};

try {
  // 1. Prüfdaten sind in der Datenbank
  const handover0 = await prisma.taskHandover.findUnique({ where: { id: "seed-tausch-nico-selina" } });
  const pause0 = await prisma.personPause.findUnique({ where: { id: "seed-urlaub-lukas" } });
  const shopCount = await prisma.shoppingItem.count({ where: { id: { in: ["seed-einkauf-milch", "seed-einkauf-brot", "seed-einkauf-tomaten", "seed-einkauf-spuelmittel"] } } });
  const selina = await prisma.person.findUnique({ where: { id: "selina" }, select: { photo: true } });
  check("Seed: Tausch, Urlaub, Einkauf, Foto", Boolean(handover0 && pause0 && shopCount === 4 && selina?.photo?.startsWith("data:image/png;base64,")), `Tausch ${handover0 ? "da" : "fehlt"}, Urlaub ${pause0 ? pause0.kind : "fehlt"}, Einkauf ${shopCount}, Foto ${selina?.photo ? "da" : "fehlt"}`);

  // 2. Handy-Liste zeigt die vier Artikel
  const adminCtx = await browser.newContext(handyOptions(states.W7_ADMIN));
  await skipWelcome(adminCtx);
  const admin = await adminCtx.newPage();
  await admin.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
  await admin.waitForSelector(".shopnow__row", { timeout: 10000 }).catch(() => {});
  const shopText = await admin.locator(".shopnow").innerText().catch(() => "");
  const alleDa = ["Milch", "Brot", "Tomaten", "Spülmittel"].every((n) => shopText.includes(n));
  check("Einkauf am Handy zeigt Prüf-Artikel", alleDa, alleDa ? "Milch, Brot, Tomaten, Spülmittel" : shopText.slice(0, 80).replace(/\n/g, " / "));

  // 3. Tausch: Nico bestätigt, dann Selina
  await admin.goto(`${base}/meine`, { waitUntil: "domcontentloaded" });
  const row = admin.locator("[data-tausch-row]").first();
  const rowDa = (await row.count()) > 0;
  check("Tausch-Anfrage am Handy sichtbar", rowDa, rowDa ? (await row.innerText()).replace(/\n+/g, " · ") : "keine Zeile");
  if (rowDa) {
    const titelText = await row.innerText();
    const erwartet = titelText.includes("Nico") && titelText.includes("Selina");
    check("Tausch zeigt Nico → Selina", erwartet);
    const btnNico = row.locator('button[type="submit"]').first();
    // Klick per DOM, damit ein schnelles Neu-Rendern der Server-Action nicht mit Playwrights Klick-Warten kollidiert.
    await btnNico.evaluate((el) => (el).click());
    await admin
      .waitForFunction(
        () => (document.querySelector("[data-tausch-stand]")?.textContent ?? "").includes("Wartet auf"),
        null,
        { timeout: 30000 },
      )
      .catch(() => {});
    const standNico = (await admin.locator("[data-tausch-stand]").first().textContent().catch(() => "")) ?? "";
    check("Nico bestätigt → wartet auf Selina", standNico.includes("Selina"), standNico.trim());

    const selinaCtx = await browser.newContext(handyOptions(states.W7_SELINA));
    await skipWelcome(selinaCtx);
    const selinaPage = await selinaCtx.newPage();
    await selinaPage.goto(`${base}/meine`, { waitUntil: "domcontentloaded" });
    const rowS = selinaPage.locator("[data-tausch-row]").first();
    const sichtbarS = (await rowS.count()) > 0;
    check("Selina sieht die Anfrage", sichtbarS);
    if (sichtbarS) {
      const btnSelina = rowS.locator('button[type="submit"]').first();
      const label = ((await btnSelina.innerText()) || "").trim();
      check("Selina-Knopf heißt Annehmen", label === "Annehmen", label);
      await btnSelina.evaluate((el) => (el).click());
      await selinaPage
        .waitForFunction(() => !document.querySelector("[data-tausch-row]"), null, { timeout: 30000 })
        .catch(() => {});
    }
    await selinaCtx.close();

    const handover1 = await prisma.taskHandover.findUnique({ where: { id: "seed-tausch-nico-selina" } });
    const task = handover1 ? await prisma.task.findUnique({ where: { id: handover1.taskId }, select: { assigneeId: true, title: true } }) : null;
    check("Tausch abgeschlossen: ACCEPTED", handover1?.status === "ACCEPTED", `status=${handover1?.status ?? "?"}, bestätigt ${handover1?.fromConfirmedAt ? "von" : "–"}/${handover1?.toConfirmedAt ? "an" : "–"}`);
    check("Zuständigkeit gewandert zu Selina", task?.assigneeId === "selina", `${task?.title ?? "?"} → ${task?.assigneeId ?? "?"}`);
    const chronik = await prisma.houseNotice.findFirst({ where: { kind: "TAUSCH" }, orderBy: { createdAt: "desc" } });
    check("Chronik-Eintrag Tausch", Boolean(chronik && /Tausch/i.test(chronik.text)), chronik?.text ?? "kein Eintrag");
    await admin.reload({ waitUntil: "domcontentloaded" });
    await admin.waitForTimeout(400);
    check("Anfrage verschwindet aus /meine", (await admin.locator("[data-tausch-row]").count()) === 0);
  }

  // 4. Urlaub und Foto am TV
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: states.W7_TV });
  const tv = await tvCtx.newPage();
  await tv.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 20000 });
  await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await tv.waitForTimeout(900);
  const tvInfo = await tv.evaluate(() => ({
    urlaub: document.querySelector("[data-tvh-urlaub]")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
    fotos: Array.from(document.querySelectorAll("[data-tvh-fotos] [data-tvh-foto-person]")).map((el) => {
      const img = el.tagName === "IMG" ? el : el.querySelector("img");
      return {
        person: el.getAttribute("data-tvh-foto-person"),
        img: img?.getAttribute("src")?.slice(0, 30) ?? null,
        n: document.querySelectorAll("[data-tvh-fotos] [data-tvh-foto-person]").length,
      };
    }),
  }));
  check("TV zeigt Lukas im Urlaub", Boolean(tvInfo.urlaub && tvInfo.urlaub.includes("Lukas") && /Urlaub/i.test(tvInfo.urlaub)), tvInfo.urlaub ?? "keine Zeile");
  const fotoSelina = tvInfo.fotos.find((f) => f.person === "selina");
  check("TV-Foto-Reihe zeigt Selinas Testbild", Boolean(fotoSelina && fotoSelina.img?.startsWith("data:image/png;base64,")), fotoSelina ? `${fotoSelina.n ?? 1} Foto, src=${fotoSelina.img}…` : `Fotos: ${tvInfo.fotos.length}`);

  // 5. Einkauf live: Handy hakt ab, TV zeigt es in unter 2 s
  await tv.goto(`${base}/tv/einkauf`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-einkauf]", { timeout: 15000 });
  await tv.waitForTimeout(600);
  await admin.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
  await admin.waitForSelector(".shopnow__row", { timeout: 10000 });
  await admin.waitForTimeout(400);
  const offene = admin.locator(".shopnow__row:not(.is-done) button").first();
  if ((await offene.count()) === 0) {
    fail("Einkauf live", "keine offene Zeile am Handy");
  } else {
    const name = ((await admin.locator(".shopnow__row:not(.is-done) .shopnow__name").first().textContent()) ?? "").trim();
    const t0 = Date.now();
    await offene.click({ force: true });
    let liveMs = -1;
    try {
      await tv.waitForFunction(
        (n) => {
          for (const el of Array.from(document.querySelectorAll("[data-tv-einkauf-zeile]"))) {
            if ((el.textContent ?? "").includes(n) && el.getAttribute("data-tv-einkauf-erledigt") === "true") return true;
          }
          return false;
        },
        name,
        { timeout: 8000, polling: 50 },
      );
      liveMs = Date.now() - t0;
    } catch {
      liveMs = -1;
    }
    check("Einkauf live: Handy → TV unter 2 s", liveMs >= 0 && liveMs < 2000, `„${name}" in ${liveMs < 0 ? "nicht gesehen" : `${liveMs} ms`}`);
  }

  await tvCtx.close();
  await adminCtx.close();
} catch (error) {
  fail("Abbruch", String(error?.message ?? error).split("\n")[0]);
} finally {
  await browser.close();
  await prisma.$disconnect().catch(() => undefined);
  await cleanup();
}

const outDir = path.join(ROOT, "screenshots", "w7");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "p3-ergebnis.json"), JSON.stringify({ results, failed }, null, 2));
console.log(`\nW7 P3: ${results.length - failed}/${results.length} grün`);
process.exit(failed > 0 ? 1 : 0);
