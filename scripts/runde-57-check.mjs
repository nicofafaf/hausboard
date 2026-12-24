#!/usr/bin/env node
/**
 * Runde 57 – Struktur aufräumen, Schritt 1.
 *
 * Prüft:
 * 1. Jede der 14 neuen Weiterleitungen antwortet mit 307/308 und das Ziel
 *    liefert nach eventuellen weiteren Weiterleitungen HTTP 200.
 * 2. Kein toter interner Link: alle href in app/ und components/ zeigen auf
 *    eine Route, eine bekannte Weiterleitung oder eine Datei in public/.
 * 3. Die fünf Dev-Seiten sind ohne Admin-Anmeldung nicht erreichbar.
 * 4. Mit Admin-Sitzung sind Text und Dev-Seiten erreichbar.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-57-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "tmp/r57-check.json";

const REDIRECTS = [
  ["/heute", "/"],
  ["/abend", "/"],
  ["/sonntag", "/woche"],
  ["/rueckblick", "/verlauf"],
  ["/mein-verlauf", "/verlauf"],
  ["/essen/einkauf", "/einkauf"],
  ["/packs", "/essen/kisten"],
  ["/packs/sammlung", "/essen/sammlung"],
  ["/packs/tv", "/tv/pack"],
  ["/verwaltung", "/verwalten"],
  ["/zuruecksetzen", "/einstellungen"],
  ["/familieparty/spiel", "/familieparty"],
  ["/familieparty/spiel/tv", "/tv/familieparty"],
  ["/dev/artbibel", "/dev/styleguide"],
];

const DEV_UNGUARDED = [
  "/dev/marke",
  "/dev/teller",
  "/dev/teller/gerichte",
  "/dev/teller/gleich",
  "/dev/wochenpack",
];

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  redirects: [],
  dev: [],
  links: { checked: 0, skipped: 0, unresolved: [], files: 0 },
  failures: [],
};
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

function cookiesFromState(file) {
  if (!fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? [])
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}
const cookie = cookiesFromState(AUTH_STATE);

async function get(url, { auth = true, manual = false } = {}) {
  const headers = {};
  if (auth && cookie) headers.cookie = cookie;
  return fetch(`${BASE}${url}`, {
    redirect: manual ? "manual" : "follow",
    headers,
    cache: "no-store",
  });
}

/* ---------- 1. Weiterleitungen ------------------------------------------ */
for (const [from, to] of REDIRECTS) {
  const first = await get(from, { manual: true });
  const status = first.status;
  const location = first.headers.get("location") ?? "";
  const locationPath = location.replace(BASE, "");
  const okStatus = status === 307 || status === 308;
  const okTarget = locationPath === to || locationPath.startsWith(`${to}?`);
  if (!okStatus) fail(`redirect-status ${from}`, { status });
  if (!okTarget) fail(`redirect-ziel ${from}`, { location, erwartet: to });

  const followed = await get(from, { manual: false });
  const finalStatus = followed.status;
  const finalUrl = followed.url.replace(BASE, "");
  if (finalStatus !== 200) fail(`redirect-final ${from}`, { finalStatus, finalUrl });

  report.redirects.push({ from, to, status, location: locationPath, finalStatus, finalUrl });
  console.log(from, "->", to, "status", status, "ziel", finalStatus);
}

/* ---------- 2. Dev-Seiten ohne Admin ------------------------------------ */
for (const route of DEV_UNGUARDED) {
  const anon = await get(route, { auth: false, manual: true });
  const anonLocation = (anon.headers.get("location") ?? "").replace(BASE, "");
  const anonBody = await anon.text().catch(() => "");
  const anonMetaRedirect = /NEXT_REDIRECT|http-equiv="refresh"/i.test(anonBody);
  const blocked =
    [307, 308, 401, 403].includes(anon.status) ||
    (anon.status === 200 && (anonLocation !== "" || anonMetaRedirect));
  if (!blocked) fail(`dev-unguarded ${route}`, { status: anon.status, location: anonLocation, meta: anonMetaRedirect });

  const withAdmin = await get(route, { auth: true, manual: false });
  const adminBody = await withAdmin.text().catch(() => "");
  const adminOk = withAdmin.status === 200 && !/NEXT_REDIRECT|http-equiv="refresh"/i.test(adminBody);
  if (!adminOk) fail(`dev-admin ${route}`, { status: withAdmin.status, meta: /NEXT_REDIRECT|http-equiv="refresh"/i.test(adminBody) });
  report.dev.push({ route, anonStatus: anon.status, anonLocation, anonMetaRedirect, adminStatus: withAdmin.status, adminOk });
  console.log("dev", route, "ohne Login", anon.status, anonLocation || (anonMetaRedirect ? "meta-refresh" : ""), "als Admin", withAdmin.status, adminOk ? "ok" : "FEHLT");
}

/* ---------- 3. Interne Links -------------------------------------------- */
function walk(dir, ext, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, ext, out);
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

function routePattern(route) {
  if (route === "/") return /^\/$/;
  const parts = route.split("/").filter(Boolean).map((part) => {
    if (/^\[.+\]$/.test(part)) return "[^/]+";
    return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });
  return new RegExp(`^/${parts.join("/")}/?$`);
}

const routeFiles = [
  ...walk("app", "page.tsx").map((f) => f.replace(/^app/, "").replace(/\/page\.tsx$/, "") || "/"),
  ...walk("app", "route.ts").map((f) => f.replace(/^app/, "").replace(/\/route\.ts$/, "") || "/"),
].map((route) => route.replace(/\/\([^/]+\)(?=\/|$)/g, "") || "/");
const routeMatchers = routeFiles.map((route) => ({ route, re: routePattern(route) }));

const publicFiles = new Set(
  walk("public", "").map((f) => "/" + f.replace(/^public\//, "").replace(/\\/g, "/")),
);

const hrefFiles = [...walk("app", ".tsx"), ...walk("components", ".tsx")];
let checked = 0;
let skipped = 0;
const unresolved = [];
const seen = new Set();

function cleanPath(raw) {
  let value = raw.trim();
  if (!value || value.startsWith("#") || value.startsWith("?")) return null;
  if (/^(https?:|mailto:|tel:|data:|blob:)/i.test(value)) return null;
  if (!value.startsWith("/")) return null;
  value = value.split("#")[0].split("?")[0];
  try { value = decodeURIComponent(value); } catch {}
  return value;
}

function resolves(value) {
  if (publicFiles.has(value)) return true;
  if (value === "/") return routeMatchers.some(({ re }) => re.test("/"));
  return routeMatchers.some(({ re }) => re.test(value));
}

function resolvesPrefix(prefix) {
  if (!prefix) return true;
  return (
    [...publicFiles].some((file) => file.startsWith(prefix)) ||
    routeMatchers.some(({ route }) => {
      const base = "/" + route.split("/").filter((p) => p && !/^\[.+\]$/.test(p) && !p.startsWith("(")).join("/");
      return base.startsWith(prefix) || prefix.startsWith(base + "/") || route.startsWith(prefix);
    })
  );
}

const attrRe = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*`([^`]*)`|\{\s*"([^"]*)"|\{\s*'([^']*)')/g;
const objRe = /\bhref\s*:\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g;
const KNOWN_REDIRECTS = new Set(REDIRECTS.map(([from]) => from));

for (const file of hrefFiles) {
  const src = fs.readFileSync(file, "utf8");
  report.links.files += 1;
  for (const re of [attrRe, objRe]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      const raw = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? "";
      if (!raw) continue;
      if (raw.includes("${")) {
        const prefix = raw.slice(0, raw.indexOf("${"));
        const cleanPrefix = cleanPath(prefix) ?? "";
        skipped += 1;
        if (cleanPrefix && !resolvesPrefix(cleanPrefix)) {
          const line = src.slice(0, m.index).split("\n").length;
          unresolved.push({ file, line, href: raw });
        }
        continue;
      }
      const value = cleanPath(raw);
      if (value === null) continue;
      checked += 1;
      if (KNOWN_REDIRECTS.has(value) || resolves(value)) continue;
      const line = src.slice(0, m.index).split("\n").length;
      unresolved.push({ file, line, href: raw });
    }
  }
}

for (const item of unresolved) {
  const key = `${item.file}:${item.line} ${item.href}`;
  if (seen.has(key)) continue;
  seen.add(key);
  fail("toter-link", item);
}
report.links.checked = checked;
report.links.skipped = skipped;
report.links.unresolved = [...seen];
console.log("Links geprüft:", checked, "dynamisch:", skipped, "offen:", seen.size);

report.failures = report.failures;
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(
  `R57: Weiterleitungen ${report.redirects.length}/${REDIRECTS.length}, Dev ${report.dev.length}/${DEV_UNGUARDED.length}, tote Links ${seen.size}, Fehler ${report.failures.length}`,
);
process.exit(report.failures.length ? 1 : 0);
