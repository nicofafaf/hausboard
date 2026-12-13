/** Runde AD: Streifen „Abends erinnern“ auf /abend, Service Worker, Testroute. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ad';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

// Headless-Chromium verweigert Benachrichtigungen. Erlaubnis und Abo werden
// für den Beleg nachgestellt; der echte Weg auf ein Handy bleibt ungeprüft.
const stub = () => {
  Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' });
  Notification.requestPermission = async () => 'granted';
  let sub = null;
  const fake = {
    endpoint: 'https://push.example.invalid/geraet-ad',
    toJSON() {
      return { endpoint: this.endpoint, keys: { p256dh: 'p'.repeat(40), auth: 'a'.repeat(20) } };
    },
    unsubscribe: async () => true,
  };
  Object.defineProperty(ServiceWorkerRegistration.prototype, 'pushManager', {
    configurable: true,
    get() {
      return {
        getSubscription: async () => sub,
        subscribe: async () => {
          sub = fake;
          return fake;
        },
      };
    },
  });
};

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await context.addInitScript(stub);
const page = await context.newPage();

const strip = () =>
  page.evaluate(() => {
    const box = document.querySelector('.abend__remind');
    const btn = document.querySelector('.abend__remindbtn');
    return {
      text: box?.textContent.replace(/\s+/g, ' ').trim(),
      h: box ? Math.round(box.getBoundingClientRect().height) : null,
      btn: btn
        ? {
            text: btn.textContent.trim(),
            h: Math.round(btn.getBoundingClientRect().height),
            w: Math.round(btn.getBoundingClientRect().width),
          }
        : null,
      pageScrollH: document.documentElement.scrollHeight,
      viewportH: innerHeight,
    };
  });

await login(page);
await page.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.abend__remind', { timeout: 20000 });
await sleep(1200);
console.log('AUS', JSON.stringify(await strip()));
await page.screenshot({ path: `${OUT}/390-streifen-aus.png` });

const sw = await page.evaluate(async () => {
  const response = await fetch('/sw.js');
  const text = await response.text();
  const registration = await navigator.serviceWorker.register('/sw.js');
  return {
    supported: 'serviceWorker' in navigator,
    status: response.status,
    type: response.headers.get('content-type'),
    bytes: text.length,
    hasPushHandler: text.includes('addEventListener("push"'),
    scope: registration.scope,
  };
});
console.log('SW', JSON.stringify(sw));

await page.getByRole('button', { name: 'Einschalten', exact: true }).click();
await sleep(1800);
console.log('AN', JSON.stringify(await strip()));
await page.screenshot({ path: `${OUT}/390-streifen-an.png` });

const test = await page.evaluate(async () => {
  const response = await fetch('/api/push/test', { method: 'POST' });
  return { status: response.status, body: await response.json().catch(() => null) };
});
console.log('TESTROUTE', JSON.stringify(test));

// iPhone ohne Startbildschirm: eigener Kontext, kein Stub.
const ios = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
});
const iosPage = await ios.newPage();
await login(iosPage);
await iosPage.goto(BASE + '/abend', { waitUntil: 'domcontentloaded' });
await iosPage.waitForSelector('.abend__remind', { timeout: 20000 });
await sleep(900);
console.log(
  'IPHONE',
  JSON.stringify(
    await iosPage.evaluate(() => ({
      text: document.querySelector('.abend__remind')?.textContent.replace(/\s+/g, ' ').trim(),
      btn: document.querySelector('.abend__remindbtn')?.textContent.trim(),
    })),
  ),
);
await iosPage.screenshot({ path: `${OUT}/390-iphone-streifen.png` });
await iosPage.getByRole('button', { name: "So geht's", exact: true }).click();
await sleep(400);
await iosPage.screenshot({ path: `${OUT}/390-iphone-blatt.png` });
console.log(
  'IPHONE_BLATT',
  JSON.stringify(
    await iosPage.evaluate(() => ({
      steps: Array.from(document.querySelectorAll('.abend__steps li')).map((li) => li.textContent.trim()),
      panelH: Math.round(document.querySelector('.abend__sheetpanel')?.getBoundingClientRect().height ?? 0),
    })),
  ),
);

await browser.close();
