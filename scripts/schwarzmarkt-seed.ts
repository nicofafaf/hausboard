/**
 * Findet Seeds für SCHWARZMARKT, mit denen der Playwright-Check deterministisch
 * läuft (Blitz + Trink, 4 Spieler): Runde 1 NIETE (Geber zahlt, Koffer zerstört),
 * Runde 2 SCHARF am Ziel, Runde 3 SCHARF am Geber (Aussscheiden), danach
 * DOPPELSCHADEN als Umschlag und GOLD in Runde 4.
 *
 * Aufruf:  npx tsx scripts/schwarzmarkt-seed.ts
 */
import { addPlayer, applyAction, advance, createRoom } from "../lib/schwarzmarkt/engine";
import type { SmAkteur, SmAktion, SmRaum } from "../lib/schwarzmarkt/types";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TV: SmAkteur = { art: "tv", tvId: "tv1" };
const hand = (id: string): SmAkteur => ({ art: "hand", spielerId: id });

function versuch(seed: number): { ok: boolean; info: string } {
  const rng = mulberry32(seed);
  let now = 1_000_000;
  let r: SmRaum = createRoom("1234", "tv1", now);
  for (let i = 0; i < 4; i += 1) {
    const res = addPlayer(r, { id: `s${i}`, name: `S${i}`, istGast: true }, now);
    if (!res.ok) return { ok: false, info: "add" };
  }
  const tv = (a: SmAktion): boolean => {
    const res = applyAction(r, TV, a, now, rng);
    r = res.raum;
    return res.ok;
  };
  const me = (id: string, a: SmAktion): boolean => {
    const res = applyAction(r, hand(id), a, now, rng);
    r = res.raum;
    return res.ok;
  };
  if (!tv({ type: "SET_SETTINGS", laenge: "BLITZ", edition: "TRINK" })) return { ok: false, info: "settings" };
  if (!tv({ type: "START" })) return { ok: false, info: "start" };
  const k1 = r.koffer;
  const g1 = r.geberId;
  if (g1 !== "s0") return { ok: false, info: "g1 " + g1 };
  if (!me("s0", { type: "WAEHLE_ZIEL", zielId: "s1" })) return { ok: false, info: "r1 ziel" };
  now += 300;
  if (!me("s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 20_000 })) return { ok: false, info: "r1 push" };
  now += 200;
  if (!me("s2", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 15_000 })) return { ok: false, info: "r1 w2" };
  if (!me("s3", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 30_000 })) return { ok: false, info: "r1 w3" };
  now += 200;
  if (!me("s0", { type: "GEBER_ZAHLEN" })) return { ok: false, info: "r1 pay" };
  if (k1 === "GOLD") return { ok: false, info: "r1 gold" };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "ROUND_END") return { ok: false, info: "r1 ende " + r.phase };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "KOFFER_INSIGHT" || r.runde !== 2) return { ok: false, info: "r2 start " + r.phase };
  const k2 = r.koffer;
  const g2 = r.geberId;
  if (g2 !== "s1") return { ok: false, info: "g2 " + g2 };
  if (k2 !== "SCHARF") return { ok: false, info: "r2 " + k2 };
  if (!me("s1", { type: "WAEHLE_ZIEL", zielId: "s2" })) return { ok: false, info: "r2 ziel" };
  now += 300;
  if (!me("s0", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 5_000 })) return { ok: false, info: "r2 w0" };
  now += 200;
  if (!me("s2", { type: "ZIEL_ANNEHMEN" })) return { ok: false, info: "r2 annehmen" };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "ROUND_END") return { ok: false, info: "r2 ende " + r.phase };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "KOFFER_INSIGHT" || r.runde !== 3) return { ok: false, info: "r3 start " + r.phase };
  const k3 = r.koffer;
  const g3 = r.geberId;
  if (g3 !== "s2") return { ok: false, info: "g3 " + g3 };
  if (k3 !== "SCHARF") return { ok: false, info: "r3 " + k3 };
  if (!me("s2", { type: "WAEHLE_ZIEL", zielId: "s0" })) return { ok: false, info: "r3 ziel" };
  now += 300;
  if (!me("s0", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 10_000 })) return { ok: false, info: "r3 push" };
  now += 200;
  if (!me("s2", { type: "GEBER_ANNEHMEN" })) return { ok: false, info: "r3 gannehmen" };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "ROUND_END") return { ok: false, info: "r3 ende " + r.phase };
  const s2 = r.spieler.find((s) => s.id === "s2");
  if (!s2 || !s2.ausgeschieden) return { ok: false, info: "s2 nicht aus " + JSON.stringify(s2) };
  now = r.phaseEndetAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "AUCTION_ROUND" || !r.auktion) return { ok: false, info: "r3 auction " + r.phase };
  const umschlag = r.auktion.umschlagId;
  if (!me("s2", { type: "GEBOT", betrag: 25_000 })) return { ok: false, info: "r3 gebot" };
  now = r.auktion.endeAt + 1;
  r = advance(r, now, rng);
  if (!r.auktion?.ergebnis || r.auktion.ergebnis.gewinnerId !== "s2") return { ok: false, info: "r3 zuschlag" };
  now = r.auktion.ergebnisEndeAt + 1;
  r = advance(r, now, rng);
  if (r.phase !== "KOFFER_INSIGHT" || r.runde !== 4) return { ok: false, info: "r4 start " + r.phase };
  const g4 = r.geberId;
  if (g4 !== "s3") return { ok: false, info: "g4 " + g4 };
  const k4 = r.koffer;
  const s2g = r.spieler.find((s) => s.id === "s2")!.geld;
  return { ok: true, info: `seed=${seed} k1=${k1} k2=${k2} k3=${k3} umschlag=${umschlag} k4=${k4} s2geld=${s2g}` };
}

let treffer = 0;
const gruende: Record<string, number> = {};
for (let seed = 1; seed <= 30000 && treffer < 5; seed += 1) {
  const v = versuch(seed);
  if (v.ok) {
    treffer += 1;
    console.log("OK", v.info);
  } else {
    const key = v.info.split(" ")[0] + " " + (v.info.split(" ")[1] ?? "");
    gruende[key] = (gruende[key] ?? 0) + 1;
  }
}
console.log(gruende);
if (treffer === 0) console.log("kein Seed gefunden");
