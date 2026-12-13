import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'https://hausnsu.de';
const CODE = process.argv[2] ?? '373834';
const OUT = 'screenshots/runde-p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, code: CODE, at: new Date().toISOString(), errors: {} };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

function watch(page, label) {
  proof.errors[label] = [];
  page.on('console', (m) => { if (m.type() === 'error') proof.errors[label].push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => proof.errors[label].push(String(e.message).slice(0, 160)));
}

const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
watch(tv, 'TV');
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${CODE}`, { waitUntil: 'domcontentloaded' });
await sleep(2500);
proof.tvText = (await tv.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 600);
await tv.screenshot({ path: `${OUT}/live-final-tv.png` });

const handy = await browser.newPage({ viewport: { width: 390, height: 844 } });
watch(handy, 'Handy');
// Lukas statt Nico: Nicos Live-Konto ist nach zu vielen Versuchen kurz gesperrt.
await handy.goto(BASE, { waitUntil: 'domcontentloaded' });
await handy.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '14201') {
  await handy.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(260);
}
const okKnopf = handy.getByRole('button', { name: 'Code bestätigen', exact: true });
if (await okKnopf.count()) await okKnopf.first().click();
else await handy.getByRole('button', { name: 'OK', exact: true }).first().click();
await sleep(2600);
console.log('login', handy.url());
await handy.goto(`${BASE}/spiele/familieparty/${CODE}`, { waitUntil: 'domcontentloaded' });
await sleep(2200);
proof.handyText = (await handy.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 600);
await handy.screenshot({ path: `${OUT}/live-final-390.png` });

await handy.goto(`${BASE}/verlauf`, { waitUntil: 'domcontentloaded' });
await sleep(2000);
proof.verlaufText = (await handy.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 900);
await handy.screenshot({ path: `${OUT}/live-verlauf-390.png`, fullPage: false });

fs.writeFileSync('/tmp/p-live-shots.json', JSON.stringify(proof, null, 2));
await browser.close();
console.log(JSON.stringify(proof, null, 2));
