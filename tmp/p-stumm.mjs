import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const CODE = process.argv[2] ?? '901250';
const OUT = 'screenshots/runde-p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, code: CODE, at: new Date().toISOString() };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${CODE}`, { waitUntil: 'domcontentloaded' });
await sleep(2200);

async function pegel(ms = 1200) {
  const rows = [];
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const v = await tv.evaluate(() => window.__fpKlangState?.() ?? null).catch(() => null);
    if (v) rows.push(v);
    await sleep(25);
  }
  return { maxRms: Math.max(0, ...rows.map((r) => r.rms)), states: [...new Set(rows.map((r) => r.state))] };
}

// Erst hören: Menü öffnen, dann eine echte Zugfolge abspielen.
await tv.getByRole('button', { name: /Menü/ }).first().click({ force: true });
await sleep(500);
const tonKnopf = tv.locator('.fp-schalter__knopf').first();
proof.vorher = {
  schalter: await tv.locator('.fp-schalter__knopf').count(),
  pressed: await tonKnopf.getAttribute('aria-pressed').catch(() => null),
};
const soundButton = tv.getByRole('button', { name: /Zug|Würfel|Klang|Fanfare|Test/ }).first();
proof.hatKlangknopf = await soundButton.count().catch(() => 0);
if (proof.hatKlangknopf) {
  await soundButton.click({ force: true }).catch(() => {});
  proof.klangVorMute = await pegel(1500);
}
await tv.screenshot({ path: `${OUT}/local-tv-vor-stumm-1280.png` });

await tonKnopf.click({ force: true });
await sleep(700);
proof.ton = await tv.evaluate(() => document.querySelector('.fp-tv')?.getAttribute('data-ton') ?? null);
proof.store = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv'));
proof.audio = await tv.evaluate(() => window.__fpKlangState?.() ?? null);
proof.pressedNachKlick = await tonKnopf.getAttribute('aria-pressed');
await tv.screenshot({ path: `${OUT}/local-tv-stumm-1280.png` });
proof.klangNachMute = proof.hatKlangknopf ? await (async () => { await soundButton.click({ force: true }).catch(() => {}); return pegel(1200); })() : null;

await tv.reload({ waitUntil: 'domcontentloaded' });
await sleep(2200);
proof.tonNachReload = await tv.evaluate(() => document.querySelector('.fp-tv')?.getAttribute('data-ton') ?? null);
proof.storeNachReload = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv'));
proof.textNachReload = (await tv.locator('body').innerText()).match(/Ton (aus|an)/g) ?? [];
await tv.getByRole('button', { name: /Menü/ }).first().click({ force: true }).catch(() => {});
await sleep(500);
proof.pressedNachReload = await tv.locator('.fp-schalter__knopf').first().getAttribute('aria-pressed').catch(() => null);
await tv.screenshot({ path: `${OUT}/local-tv-stumm-reload-1280.png` });

// Zurückschalten, damit der Test die Einstellung nicht dauerhaft ändert.
await tv.locator('.fp-schalter__knopf').first().click({ force: true }).catch(() => {});
await sleep(400);
proof.zurueck = await tv.evaluate(() => localStorage.getItem('fp:feedback:tv'));

fs.writeFileSync('/tmp/p-stumm.json', JSON.stringify(proof, null, 2));
await browser.close();
console.log(JSON.stringify(proof, null, 2));
