import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
for (const [route,name] of [['/woche','woche-tv-1280.png'],['/essen','essen-tv-1280.png'],['/essen/kisten/alltag','kiste-tv-1280.png']]) {
  await page.goto('http://127.0.0.1:3006'+route, { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'screenshots/runde-f/'+name });
  console.log(route, await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]));
}
await page.setViewportSize({ width: 390, height: 844 });
await page.goto('http://127.0.0.1:3006/woche', { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots/runde-f/woche-390.png' });
await browser.close();
