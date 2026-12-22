import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const env = {}; for (const l of readFileSync(".env","utf8").split("\n")) { const i=l.indexOf("="); if(i>0) env[l.slice(0,i).trim()]=l.slice(i+1).trim().replace(/^["']|["']$/g,""); }
const prisma = new PrismaClient();
const hash = (t) => createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${t}`).digest("hex");
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
await prisma.session.create({ data: { tokenHash: hash(token), personId: nico.id, role: "ADMIN", expiresAt: new Date(Date.now()+86400000) } });
const dirs = readFileSync("/tmp/playlibs/dirs.txt","utf8").trim().split("\n").join(":");
const browser = await chromium.launch({ channel:"chromium", args:["--no-sandbox","--disable-gpu"], env:{...process.env, LD_LIBRARY_PATH:dirs, FONTCONFIG_FILE:"/tmp/playlibs/fonts.conf"} });
const ctx = await browser.newContext({ viewport:{width:1280,height:720}, userAgent:"Mozilla/5.0 (Linux; Android 9; BRAVIA 4K GB ATV3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", locale:"de-DE" });
await ctx.addCookies([{ name:"hausboard_session", value:token, url:"http://127.0.0.1:3027", httpOnly:true, sameSite:"Lax" }]);
await prisma.weekDraw.deleteMany({});
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3027/woche/zug", { waitUntil:"networkidle" });
await sleep(500);
await page.locator("button", { hasText:"Wochenzug starten" }).click();
await sleep(400);
const m = await page.evaluate(() => {
  const d=document.querySelector(".detail__main"); const b=[...document.querySelectorAll(".zugp__confirm button")].find(e=>e.textContent.includes("jetzt ziehen")); const r=b.getBoundingClientRect();
  return { innerHeight, scrollTop:d.scrollTop, maxScroll:d.scrollHeight-d.clientHeight, confirmTop:Math.round(r.top), confirmBottom:Math.round(r.bottom), confirmInView:r.top<innerHeight&&r.bottom<=innerHeight };
});
await page.screenshot({ path:"screenshots/fix-tv-scroll/02b-vorher-bestaetigung-1280x720.png" });
await page.keyboard.press("ArrowDown"); await sleep(800);
const after = await page.evaluate(() => { const d=document.querySelector(".detail__main"); return { scrollTop:d.scrollTop, active:document.activeElement?.tagName }; });
console.log(JSON.stringify({ before720:m, afterArrowDown:after }));
await browser.close(); await prisma.$disconnect();
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
