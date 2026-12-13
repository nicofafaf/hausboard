import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addCookies([{ name: 'hausboard_session', value: token, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
await page.addInitScript(() => {
  const Orig = window.AudioContext;
  const state = window.__audio = { created: 0, starts: 0, states: [], freqs: [], types: [], errors: [] };
  if (!Orig) { state.errors.push('no AudioContext'); return; }
  window.AudioContext = new Proxy(Orig, {
    construct(Target, args) {
      const ctx = Reflect.construct(Target, args);
      state.created += 1;
      state.states.push(ctx.state);
      const make = ctx.createOscillator.bind(ctx);
      ctx.createOscillator = () => {
        const osc = make();
        const start = osc.start.bind(osc);
        osc.start = (...a) => { state.starts += 1; state.freqs.push(osc.frequency.value); state.types.push(osc.type); state.states.push(ctx.state); return start(...a); };
        return osc;
      };
      return ctx;
    },
  });
});
await page.goto('http://127.0.0.1:3006/essen/kisten/alltag', { waitUntil: 'networkidle' });
await page.locator('button.kpack__primary').click();
await page.waitForTimeout(8000);
console.log(await page.evaluate(() => ({ audio: window.__audio, text: document.body.innerText.slice(0,220) })));
await page.screenshot({ path: 'screenshots/runde-f/kiste-nach-zug-390.png' });
await browser.close();
