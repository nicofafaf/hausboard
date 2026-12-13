/** Prüft die Sitzung in der Datenbank: anlegen, Riss schreiben, TV lesen, ablaufen. */
import { PrismaClient } from '@prisma/client';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prisma = new PrismaClient();
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const code = await page.locator('.packs__tv strong').first().innerText();
console.log('code', code);

const row = await prisma.packSession.findUnique({ where: { code } });
console.log('db nach anlegen', row && { tier: row.tier, phase: row.phase, progress: row.progress, cards: Array.isArray(row.cards) ? row.cards.length : row.cards });

const tv = await context.newPage();
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
console.log('tv zu', (await tv.locator('.packtv__percent').innerText().catch(() => '?')));

// Riss bis etwa 50 Prozent ziehen und halten.
const box = await page.locator('.pack').boundingBox();
const startX = box.x + box.width / 2;
const startY = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
await page.mouse.move(startX, startY);
await page.mouse.down();
for (let i = 1; i <= 12; i += 1) {
  await page.mouse.move(startX, startY + (travel * 0.5 * i) / 12, { steps: 2 });
  await sleep(45);
}
await sleep(900);
const mid = await prisma.packSession.findUnique({ where: { code } });
console.log('db bei 50', mid && { phase: mid.phase, progress: Number(mid.progress.toFixed(2)), notches: mid.notches });
console.log('tv bei 50', (await tv.locator('.packtv__percent').innerText().catch(() => '?')));

await page.mouse.move(startX, startY + travel, { steps: 12 });
await page.mouse.up();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(600);
await page.locator('.drawcard').first().click();
await sleep(600);
const open = await prisma.packSession.findUnique({ where: { code } });
console.log('db offen', open && { phase: open.phase, progress: Number(open.progress.toFixed(2)), cards: Array.isArray(open.cards) ? open.cards.length : open.cards });
await sleep(900);
console.log('tv karten', await tv.locator('.packtv__card').count());

// Ablauf: Datensatz künstlich altern lassen.
await prisma.$executeRaw`UPDATE "PackSession" SET "updatedAt" = now() - interval '31 minutes' WHERE code = ${code}`;
const stale = await fetch(`${BASE}/api/packs/session/${code}`).then((r) => r.status);
const gone = await prisma.packSession.findUnique({ where: { code } });
console.log('alt: status', stale, 'zeile', gone ? 'noch da' : 'gelöscht');

// Aufräumen beim Anlegen: alte Zeile anlegen, neue Sitzung starten.
await prisma.packSession.create({
  data: { code: '0001', tier: 'bronze', serial: 'BRZ-TEST', progress: 0, notches: 0, phase: 'zu', cards: [] },
});
await prisma.$executeRaw`UPDATE "PackSession" SET "updatedAt" = now() - interval '40 minutes' WHERE code = '0001'`;
for (let i = 0; i < 8; i += 1) {
  const next = page.getByRole('button', { name: 'Karte aufdecken' });
  if (!(await next.count())) break;
  await next.click();
  await sleep(250);
}
await page.getByRole('button', { name: 'Noch ein Pack' }).click();
await sleep(1200);
await page.getByRole('listitem', { name: /^Silber Pack/ }).click();
await sleep(2000);
const old = await prisma.packSession.findUnique({ where: { code: '0001' } });
console.log('aufgeräumt', old ? 'nein' : 'ja');

await prisma.$disconnect();
await browser.close();
