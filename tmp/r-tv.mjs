import { PrismaClient } from '@prisma/client';
import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p = new PrismaClient();
await p.packSession.deleteMany({ where: { code: '8888' } });
await p.packSession.create({ data: { code: '8888', tier: 'gold', serial: 'GLD-TEST', progress: 0, notches: 0, phase: 'zu', cards: [] } });
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 200)));
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 200)));
await page.goto('http://127.0.0.1:3008/packs/tv?code=8888', { waitUntil: 'domcontentloaded' });
await sleep(1500);
console.log('start', await page.locator('.packtv__percent').innerText().catch(() => '?'));
for (const progress of [0.2, 0.5, 0.9]) {
  await fetch('http://127.0.0.1:3008/api/packs/session/8888', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phase: 'riss', progress, notches: Math.floor(progress * 7) }) });
  await sleep(1200);
  console.log('nach', progress, await page.locator('.packtv__percent').innerText().catch(() => '?'));
}
await p.$disconnect();
await b.close();
