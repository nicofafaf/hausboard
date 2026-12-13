/** Runde AB: Bühne Haushalt bei 1280x720 und 1920x1080. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ab';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = Number(process.argv[2] ?? 1280);
const H = Number(process.argv[3] ?? 720);

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of '28660') {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(110);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2200);
}

const context = await browser.newContext({ viewport: { width: W, height: H } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
await login(page);

const post = await page.evaluate(async () => {
  const started = performance.now();
  const res = await fetch('/api/tv/buehne', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ stage: 'haushalt', counts: { open: 5, mustToday: 2 } }),
  });
  const data = await res.json();
  return { ms: Math.round(performance.now() - started), status: res.status, counts: data.counts, stage: data.stage };
});
console.log('POST', W, JSON.stringify(post));

await page.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.tvh', { timeout: 20000 });
await sleep(900);

const measure = () =>
  page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const fs = (s) => {
      const el = q(s);
      return el ? Math.round(parseFloat(getComputedStyle(el).fontSize)) : null;
    };
    const list = q('.tvh__tasks');
    return {
      stage: q('.tvb')?.getAttribute('data-stage'),
      scrollH: document.documentElement.scrollHeight,
      viewportH: window.innerHeight,
      date: q('.tvh__date')?.textContent.trim(),
      clock: q('.tvh__clock')?.textContent.trim(),
      sentence: q('.tvh__sentence')?.textContent.trim(),
      people: [...document.querySelectorAll('.tvh__person')].map((el) => el.innerText.replace(/\n/g, ' ')),
      tasks: [...document.querySelectorAll('.tvh__task')].map((el) => el.innerText.replace(/\n/g, ' ')),
      full: Boolean(q('.tvh__full')),
      pages: [...document.querySelectorAll('.tvh__fulltask')].length,
      pageno: q('.tvh__pageno')?.textContent.trim() ?? null,
      fonts: {
        date: fs('.tvh__date'),
        clock: fs('.tvh__clock'),
        sentence: fs('.tvh__sentence'),
        title: fs('.tvh__tasktitle'),
        meta: fs('.tvh__taskmeta'),
        name: fs('.tvh__name'),
        points: fs('.tvh__points'),
      },
      listBox: list ? { h: Math.round(list.getBoundingClientRect().height), bottom: Math.round(list.getBoundingClientRect().bottom) } : null,
      shellScroll: document.body.scrollHeight,
    };
  });

const first = await measure();
console.log('BUHNE', W, JSON.stringify(first, null, 1));
await page.screenshot({ path: `${OUT}/${W}-buehne.png` });

// 8 s: die Liste rückt eine Aufgabe weiter.
const before = first.tasks.map((t) => t.split('\n')[0]);
await sleep(8600);
const second = await measure();
const after = second.tasks.map((t) => t.split('\n')[0]);
console.log('ROTATION', W, JSON.stringify({ before: before.slice(0, 2), after: after.slice(0, 2), changed: before[0] !== after[0] }));
await page.screenshot({ path: `${OUT}/${W}-buehne-gedreht.png` });

// 30 s ohne Eingabe: Vollbild. Auf den Wechsel warten, dann Seite 1 sehen.
const waitStart = Date.now();
while (!(await page.evaluate(() => Boolean(document.querySelector('.tvh__full'))))) {
  if (Date.now() - waitStart > 40000) break;
  await sleep(400);
}
console.log('VOLLBILD_WARTE_MS', Date.now() - waitStart);
await sleep(600);
const full = await measure();
console.log('VOLLBILD', W, JSON.stringify(full, null, 1));
await page.screenshot({ path: `${OUT}/${W}-vollbild-1.png` });

await sleep(10500);
const page2 = await measure();
console.log('SEITE2', W, JSON.stringify({ pages: page2.pages, pageno: page2.pageno, tasks: page2.tasks.length, full: page2.full }));
await page.screenshot({ path: `${OUT}/${W}-vollbild-2.png` });

await page.keyboard.press('Escape');
await sleep(600);
const back = await measure();
console.log('ZURUECK', W, JSON.stringify({ full: back.full, stage: back.stage, tasks: back.tasks.length }));
await page.screenshot({ path: `${OUT}/${W}-zurueck.png` });

await browser.close();
