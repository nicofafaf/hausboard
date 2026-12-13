import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('https://hausnsu.de', { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
const val = () => p.evaluate(() => document.querySelector('input[name="code"]')?.value ?? '');
const clear = async () => { for (let i = 0; i < 8; i += 1) { if (!(await val())) break; await p.getByRole('button', { name: 'Letzte Ziffer löschen', exact: true }).first().click(); await sleep(200); } };
for (let a = 0; a < 4; a += 1) {
  await clear();
  for (const d of '22012') { await p.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(260); }
  console.log('versuch', a, 'feld', await val());
  if ((await val()) === '22012') break;
}
await p.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(3000);
console.log('url', p.url());
if (/fehler=/.test(p.url())) { await b.close(); process.exit(1); }
await p.goto('https://hausnsu.de/packs', { waitUntil: 'domcontentloaded' });
await sleep(1800);
console.log(JSON.stringify(await p.evaluate(() => Array.from(document.querySelectorAll('.packcard')).map((n) => n.getAttribute('aria-label')))));
console.log('kopf', await p.locator('.stage__day').innerText().catch(() => '?'));
await p.screenshot({ path: 'screenshots/runde-r/07-packs-nach-zug.png' });
const main = await p.evaluate(() => { const m = document.querySelector('.detail__main') ?? document.querySelector('main'); return m ? { c: m.clientHeight, s: m.scrollHeight } : null; });
console.log('main', JSON.stringify(main));
await b.close();
