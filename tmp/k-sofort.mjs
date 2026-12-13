import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3007';
const OUT = 'screenshots/runde-k';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const codes = { nico: '28660', selina: '08162' };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
async function login(page, code) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(700);
  for (const digit of code) await page.getByRole('button', { name: `Ziffer ${digit}`, exact: true }).click();
  const go = page.getByRole('button', { name: 'Code bestätigen', exact: true });
  if (await go.isEnabled().catch(() => false)) await go.click();
  await page.waitForURL(/neu=1/, { timeout: 15000 });
}
async function phone(name) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await login(page, codes[name]);
  return page;
}

const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await tvContext.newPage();
tv.setDefaultTimeout(15000);
await tv.goto(`${BASE}/familieparty/spiel/sofort`, { waitUntil: 'domcontentloaded' });
await tv.getByRole('heading', { name: 'Sofortspiel' }).waitFor();
await sleep(1200);
await tv.screenshot({ path: `${OUT}/01-sofort-choice-1280.png` });
await tv.getByRole('button', { name: /Neckarturm: Wie weit/ }).click();
await sleep(1200);
await tv.getByText('/familieparty/spiel/sofort/').waitFor({ timeout: 15000 });
const code = (await tv.locator('strong').filter({ hasText: /^\d{6}$/ }).first().innerText()).trim();
console.log('code', code);
await tv.screenshot({ path: `${OUT}/02-sofort-lobby-1280.png` });

const nico = await phone('nico');
const selina = await phone('selina');
await nico.goto(`${BASE}/familieparty/spiel/sofort/${code}`, { waitUntil: 'domcontentloaded' });
await selina.goto(`${BASE}/familieparty/spiel/sofort/${code}`, { waitUntil: 'domcontentloaded' });
await nico.getByText('Du bist dabei.').waitFor({ timeout: 15000 });
await selina.getByText('Du bist dabei.').waitFor({ timeout: 15000 });
await tv.getByText('Nico').waitFor({ timeout: 15000 });
await tv.screenshot({ path: `${OUT}/03-sofort-lobby-full-1280.png` });
await tv.getByRole('button', { name: 'Durchgang starten' }).click();
await tv.getByText('Gleich geht es los').waitFor({ timeout: 15000 });
await tv.waitForTimeout(3400);
await nico.locator('input[type=range]').waitFor({ timeout: 15000 });
await selina.locator('input[type=range]').waitFor({ timeout: 15000 });
await tv.screenshot({ path: `${OUT}/04-sofort-task-1280.png` });
await nico.screenshot({ path: `${OUT}/04-sofort-task-390.png` });
async function guess(page, value) {
  const range = page.locator('input[type=range]').first();
  await range.evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await page.locator('button').filter({ hasText: /Strecke schätzen|Bestätigen|Schätzen/ }).first().click({ force: true });
}
await guess(nico, 350);
await guess(selina, 2000);
await tv.getByText('Ergebnis').waitFor({ timeout: 20000 });
await sleep(700);
await tv.screenshot({ path: `${OUT}/05-sofort-result-1280.png` });
await nico.screenshot({ path: `${OUT}/05-sofort-result-390.png` });
const text = await tv.locator('body').innerText();
console.log(text.slice(0, 700));
console.log('hasTaler', text.includes('Taler'), 'scroll', await tv.evaluate(() => ({ s: document.scrollingElement?.scrollHeight, i: innerHeight })));
await browser.close();
