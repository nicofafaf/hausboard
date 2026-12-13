import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${B}/dev/familieparty?neu=1&spieler=2&dauer=15`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const s = [...document.querySelectorAll(".fp-tv *")].filter((n) => (n.textContent ?? "").trim() && n.childElementCount === 0 && n.getBoundingClientRect().height > 0);
    return { doc: document.documentElement.scrollHeight, body: document.body.scrollHeight, ih: innerHeight, unten: s.filter((n) => n.getBoundingClientRect().bottom > innerHeight + 1).map((n) => (n.textContent ?? "").trim().slice(0, 24)).slice(0, 3) };
  });
  console.log(`${w}x${h}`, JSON.stringify(r));
  await p.close();
}
await b.close();
