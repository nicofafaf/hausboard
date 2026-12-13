import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
for (const [width, height, name] of [[1280, 720, '14-sofort-choice-final-1280'], [1920, 1080, '14-sofort-choice-final-1920']]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('http://127.0.0.1:3007/familieparty/spiel/sofort', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Sofortspiel' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  const cards = await page.locator('button').filter({ hasText: /Spiel wählen/ }).count();
  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    overflow: getComputedStyle(document.documentElement).overflow,
  }));
  console.log(name, { cards, ...metrics });
  await page.screenshot({ path: `screenshots/runde-k/${name}.png`, timeout: 10000 });
  await page.close();
}
await browser.close();
