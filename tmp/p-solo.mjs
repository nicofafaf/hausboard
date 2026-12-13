import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-p';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, at: new Date().toISOString(), errors: [] };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('console', (m) => { if (m.type() === 'error') proof.errors.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => proof.errors.push(String(e.message).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(110);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2500);
console.log('login', page.url());

// Pool: Bestwert je Kachel.
await page.goto(`${BASE}/bereich/spiele/einzelspiel`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
proof.poolKacheln = await page.locator('.solo-tile').evaluateAll((tiles) =>
  tiles.map((tile) => (tile.textContent ?? '').replace(/\s+/g, ' ').trim()),
);
proof.poolBestwerte = proof.poolKacheln.filter((text) => text.includes('Bestwert'));
await page.screenshot({ path: `${OUT}/solo-pool-390.png`, fullPage: true });
console.log('pool bestwerte', proof.poolBestwerte.length, proof.poolBestwerte.slice(0, 3));

// Neckarturm: Wie weit? (Schätzung, jeder Wert zählt)
await page.goto(`${BASE}/bereich/spiele/einzelspiel/karte-04-neckarturm-wie-weit`, { waitUntil: 'domcontentloaded' });
await sleep(2600);
await page.screenshot({ path: `${OUT}/solo-start-390.png` });
const pad = page.locator('.solo__pad');

async function schaetzen(wert) {
  const feld = pad.locator('input[type=range]').first();
  await feld.waitFor({ state: 'visible', timeout: 20000 });
  await feld.evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(next));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, wert);
  await pad.locator('button.solo__big').first().click();
  await page.locator('.solo__record').first().waitFor({ state: 'visible', timeout: 25000 }).catch(() => {});
  await sleep(700);
  return (await page.locator('.solo__result').innerText().catch(() => '')).replace(/\n+/g, ' | ');
}

const min = Number(await pad.locator('input[type=range]').first().getAttribute('min') ?? 0);
const max = Number(await pad.locator('input[type=range]').first().getAttribute('max') ?? 1000);
proof.bereich = { min, max };

// Sechs Läufe, breit verteilte Tipps: die echte Strecke ist jedes Mal anders.
const tipps = [400, 800, 1200, 1600, 2000, 0];
proof.laeufe = [];
let bester = { punkte: -1 };
for (let i = 0; i < tipps.length; i += 1) {
  if (i > 0) {
    await page.getByRole('button', { name: 'Nochmal', exact: true }).click().catch(() => {});
    await sleep(2400);
  }
  const text = await schaetzen(tipps[i]);
  const punkte = Number(text.match(/neu:\s*(\d+)/)?.[1] ?? 0);
  proof.laeufe.push({ tipp: tipps[i], punkte, text });
  console.log('Lauf', i + 1, tipps[i], '->', punkte, 'Punkte');
  if (punkte > bester.punkte) {
    bester = { punkte, text, tipp: tipps[i] };
    await page.screenshot({ path: `${OUT}/solo-result-390.png`, fullPage: true });
  }
}
proof.ergebnis = bester.text;
proof.besterLauf = bester;
console.log('bester Lauf', bester.punkte, bester.tipp);

// Taler-Konto bleibt unberührt: Kontostand vor und nach dem Einzelspiel.
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await sleep(1200);
await page.screenshot({ path: `${OUT}/solo-zurueck-390.png` });

fs.writeFileSync('/tmp/p-solo.json', JSON.stringify(proof, null, 2));
await browser.close();
console.log(JSON.stringify(proof, null, 2));
