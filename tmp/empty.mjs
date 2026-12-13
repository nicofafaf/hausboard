import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const routes = ['/essen','/essen/kisten','/essen/kisten/alltag','/essen/sammlung','/essen/einkauf','/woche'];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
for (const route of routes) {
  await page.goto('http://127.0.0.1:3006' + route, { waitUntil: 'networkidle' });
  const info = await page.evaluate(() => {
    const txt = document.body.innerText.replace(/\n+/g,' | ').slice(0,700);
    return { doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight], text: txt };
  });
  console.log(route, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/runde-f/empty-${route.replaceAll('/','-').replace(/^-/,'')}-390.png` });
}
await browser.close();
