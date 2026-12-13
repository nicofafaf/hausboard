import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3007';
const GAME = process.argv[2] ?? 'karte-01-hafen-blitz';
const OUT = process.argv[3] ?? '21-karte01-task-tv.png';
const r = await fetch(`${BASE}/api/dev/schleuse`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ op: 'aufbau', game: GAME }),
}).then((x) => x.json());
console.log(r.code);
const b = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`${BASE}/familieparty/spiel/tv?code=${r.code}`, { waitUntil: 'domcontentloaded' });
for (let i = 0; i < 20; i += 1) {
  const s = await fetch(`${BASE}/api/spiele/${r.code}/state?view=tv`).then((x) => x.json());
  if (s.familieparty?.minigame?.status === 'lauf') { console.log('lauf'); break; }
  await new Promise((x) => setTimeout(x, 250));
}
await new Promise((x) => setTimeout(x, 4000));
console.log('shooting');
await p.screenshot({ path: `screenshots/runde-j/${OUT}`, timeout: 5000 });
console.log('shot done');
await b.close();
