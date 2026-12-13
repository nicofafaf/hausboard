import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
await page.goto('http://127.0.0.1:3006/woche', { waitUntil: 'networkidle' });
const metrics = await page.evaluate(() => {
  const r = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  const bar = document.querySelector('.stage__bar');
  const track = document.querySelector('.area-rail__track');
  const items = [...document.querySelectorAll('.stage__bar .area-rail__item')];
  return {
    dpr: devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    body: [document.body.scrollWidth, document.body.scrollHeight],
    bar: r(bar), track: r(track),
    trackScroll: track ? [track.scrollWidth, track.clientWidth, track.scrollLeft] : null,
    items: items.map(el => ({ text: el.textContent?.trim(), ...r(el) })),
    stage: r(document.querySelector('.stage')),
  };
});
console.log(JSON.stringify(metrics, null, 2));
await page.screenshot({ path: 'screenshots/runde-f/woche-before-390.png', fullPage: false });
await browser.close();
