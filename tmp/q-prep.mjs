/** Lokale Vorbereitung: Sammlung leeren, je Tier ein Pack öffnen, dann zwei
 *  Bronze-Gerichte entfernen, damit „5 von 7 geöffnet“ sichtbar ist. */
import { PrismaClient } from '@prisma/client';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prisma = new PrismaClient();
await prisma.recipeCollection.deleteMany({});
console.log('sammlung geleert');
await prisma.$disconnect();

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(130);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);

await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1400);
const names = ['Bronze', 'Silber', 'Gold', 'Prisma'];
const bronzeNames = [];
for (const name of names) {
  await page.getByRole('listitem', { name: new RegExp(`^${name} Pack`) }).click();
  await sleep(500);
  await page.getByRole('button', { name: /aufreißen/ }).click();
  await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
  await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
  await sleep(500);
  if (name === 'Bronze') {
    const card = page.locator('.drawcard').first();
    const first = await card.locator('.drawcard__name').innerText();
    bronzeNames.push(first);
    await card.click();
    await sleep(300);
    for (let index = 0; index < 6; index += 1) {
      const next = page.getByRole('button', { name: 'Karte aufdecken' });
      if (!(await next.count())) break;
      const label = await page.locator('.drawcard__name').first().innerText().catch(() => '');
      if (label) bronzeNames.push(label);
      await next.click();
      await sleep(250);
    }
    const grid = await page.locator('.reveal__grid .minicard strong').allInnerTexts().catch(() => []);
    for (const entry of grid) if (!bronzeNames.includes(entry)) bronzeNames.push(entry);
  } else {
    for (let index = 0; index < 7; index += 1) {
      const next = page.getByRole('button', { name: 'Karte aufdecken' });
      if (!(await next.count())) break;
      await next.click();
      await sleep(200);
    }
  }
  console.log(name, 'geöffnet');
  await page.getByRole('button', { name: 'Noch ein Pack' }).click({ timeout: 5000 }).catch(() => {});
  await sleep(600);
}

console.log('bronze karten', bronzeNames);
await browser.close();

const p2 = new PrismaClient();
const rows = await p2.recipe.findMany({ where: { name: { in: bronzeNames } }, select: { id: true, name: true } });
const remove = rows.slice(0, 2);
if (remove.length) {
  await p2.recipeCollection.deleteMany({ where: { recipeId: { in: remove.map((row) => row.id) } } });
}
console.log('entfernt', remove.map((row) => row.name));
console.log('sammlung', await p2.recipeCollection.count());
await p2.$disconnect();
