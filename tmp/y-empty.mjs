/** Runde Y: leerer Bestand zeigt einen Satz und den Weg zum Einkauf. */
import { chromium } from 'playwright-core';
import { PrismaClient } from '@prisma/client';

const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prisma = new PrismaClient();

const ids = (
  await prisma.shoppingItem.findMany({ where: { deletedAt: null }, select: { id: true } })
).map((item) => item.id);
await prisma.shoppingItem.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date() } });
console.log('soft deleted', ids.length);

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
await page.goto(BASE + '/essen/sammlung', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.koch', { timeout: 20000 });
await sleep(600);
const note = await page.evaluate(() => ({
  title: document.querySelector('.koch__note h2')?.textContent,
  text: document.querySelector('.koch__note p')?.textContent,
  link: document.querySelector('.koch__note a')?.getAttribute('href'),
  rows: document.querySelectorAll('.kochrow').length,
}));
console.log('empty', JSON.stringify(note));
await page.screenshot({ path: 'screenshots/runde-y/390-leer.png' });
await browser.close();

await prisma.shoppingItem.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
console.log('restored', ids.length);
await prisma.$disconnect();
