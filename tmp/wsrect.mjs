import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
await page.goto('http://127.0.0.1:3006/woche', { waitUntil: 'networkidle' });
console.log(await page.evaluate(() => {
  const row=document.querySelector('.wsblock__row');
  const label=document.querySelector('.wsblock__label');
  const list=document.querySelector('.wsblock__list');
  const task=document.querySelector('.wsblock__task');
  const cs=(el)=>el?{rect:el.getBoundingClientRect().toJSON(),display:getComputedStyle(el).display,cols:getComputedStyle(el).gridTemplateColumns,gap:getComputedStyle(el).gap,fs:getComputedStyle(el).fontSize}:null;
  return {row:cs(row),label:cs(label),list:cs(list),task:cs(task)};
}));
await browser.close();
