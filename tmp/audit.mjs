import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const routes = ['/essen','/essen/kisten','/essen/kisten/alltag','/essen/kisten/feierabend','/essen/sammlung','/essen/einkauf','/woche'];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
const out = {};
for (const route of routes) {
  await page.goto('http://127.0.0.1:3006' + route, { waitUntil: 'networkidle' });
  out[route] = await page.evaluate(() => {
    const visible = (el) => {
      const s = getComputedStyle(el); const r = el.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    };
    const cls = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0,3).join('.') : '');
    const over = [...document.querySelectorAll('body *')].filter(visible).map(el => ({el, r: el.getBoundingClientRect()})).filter(x => x.r.right > 390.5 || x.r.left < -0.5).slice(0,12).map(x => ({ tag: cls(x.el), text: (x.el.textContent||'').trim().slice(0,50), left: Math.round(x.r.left), right: Math.round(x.r.right), width: Math.round(x.r.width) }));
    const targets = [...document.querySelectorAll('a,button,input,summary,select,textarea,[role="button"]')].filter(visible).map(el => ({el, r: el.getBoundingClientRect()})).filter(x => x.r.width < 43.5 || x.r.height < 43.5).slice(0,30).map(x => ({ tag: cls(x.el), text: ((x.el.textContent||x.el.getAttribute('aria-label')||'')).trim().slice(0,40), w: Math.round(x.r.width), h: Math.round(x.r.height) }));
    const small = [...document.querySelectorAll('body *')].filter(visible).filter(el => {
      const direct = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (!direct) return false;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      return fs < 15.99;
    }).slice(0,40).map(el => ({ tag: cls(el), text: (el.textContent||'').trim().slice(0,50), fs: getComputedStyle(el).fontSize }));
    return {
      doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      viewport: [innerWidth, innerHeight],
      over, targets, small,
      h1: document.querySelector('h1')?.textContent?.trim(),
    };
  });
  await page.screenshot({ path: `screenshots/runde-f/before${route.replaceAll('/','-')}-390.png`, fullPage: false });
}
fs.writeFileSync('/tmp/runde-f-audit-before.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
