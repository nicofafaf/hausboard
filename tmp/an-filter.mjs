import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-an";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const prisma = new PrismaClient();
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
const session = await prisma.session.create({
  data: {
    tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"),
    personId: nico.id,
    role: nico.role,
    expiresAt: new Date(Date.now() + 3600_000),
  },
});

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
const page = await context.newPage();
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.evaluate(async () => {
  await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) });
});
await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh", { timeout: 20000 });
await sleep(1500);

const names = () => page.evaluate(() => Array.from(document.querySelectorAll(".tvh__name")).map((el) => el.textContent?.trim()));
const offsetStart = await page.evaluate(() => Date.now());
console.log("VORHER", JSON.stringify(await names()));

// Zwei Personen ohne Aufgaben anlegen (wie Kai und Kevin auf live).
const made = [];
for (const [id, name, order] of [["an-kai", "Kai", 90], ["an-kevin", "Kevin", 91]]) {
  await prisma.person.create({
    data: {
      id,
      name,
      role: "GUEST",
      rotationOrder: order,
      active: true,
      canConfirm: false,
      earnsPoints: false,
      getsReminders: false,
    },
  });
  made.push(id);
}
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh", { timeout: 20000 });
await sleep(1500);
console.log("MIT_KAI_KEVIN", JSON.stringify(await names()));
await page.screenshot({ path: `${OUT}/1280x720-normal-lokal.png` });

// 20 s beobachten: rückt etwas? (Es soll stillstehen.)
let last = JSON.stringify(await names());
const seen = [last];
for (let i = 0; i < 20; i += 1) {
  await sleep(1000);
  const now = JSON.stringify(await names());
  if (now !== last) {
    seen.push(now);
    last = now;
  }
}
console.log("RUECKEN", seen.length > 1, seen.length, "seit", Math.round((Date.now() - offsetStart) / 1000), "s");
console.log("VERLAUF", JSON.stringify(seen));

for (const id of made) await prisma.person.delete({ where: { id } });
console.log("GELOESCHT", made.length);
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.evaluate(async () => {
  await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "heute" }) });
});
await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
