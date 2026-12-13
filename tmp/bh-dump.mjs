import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const tv = await b.newPage({ viewport: { width: 1600, height: 900 } });
const pad = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=20`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pad.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pad.waitForTimeout(1500);
const st = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const el = async () => pad.evaluate(() => Array.from(document.querySelectorAll("button, a, input, [role=button]")).map((n) => {
  const r = n.getBoundingClientRect();
  const s = getComputedStyle(n);
  return { tag: n.tagName.toLowerCase(), text: (n.textContent ?? n.getAttribute("aria-label") ?? "").trim().slice(0, 40), visible: r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none", w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), disabled: n.disabled ?? undefined };
}));
const lines = ["# Was das Handy anbietet (Testzugang)", "", `Raum ${code}, zwei Spieler, Handy A (p:ada), 390x844.`, ""];
for (let i = 0; i < 4; i += 1) {
  const s = await st();
  const list = await el();
  lines.push(`## Zug ${i + 1}: Phase ${s.phase}, Runde ${s.round}, am Zug ${s.turnId ?? "?"}, Minispiel ${s.minigame?.status ?? "-"}, Duell ${s.duel?.status ?? "-"}`);
  lines.push("", "| Element | Text | sichtbar | Größe | Position |", "|---|---|---|---|---|");
  for (const e of list) lines.push(`| ${e.tag}${e.disabled ? " (gesperrt)" : ""} | ${e.text || "—"} | ${e.visible ? "ja" : "nein"} | ${e.w}×${e.h} | ${e.x},${e.y} |`);
  lines.push("");
  await pad.waitForTimeout(2500);
}
fs.writeFileSync("tmp/bh-handy-elemente.md", lines.join("\n"));
console.log(lines.join("\n").slice(0, 4000));
await b.close();
