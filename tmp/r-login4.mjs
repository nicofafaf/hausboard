import { chromium } from 'playwright-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('https://hausnsu.de', { waitUntil: 'domcontentloaded' });
await sleep(2500);
console.log(JSON.stringify(await p.evaluate(() => Array.from(document.querySelectorAll('button')).map((n) => ({ text: n.innerText.trim(), aria: n.getAttribute('aria-label'), cls: n.className.slice(0, 40), type: n.type }))), null, 1));
await b.close();
