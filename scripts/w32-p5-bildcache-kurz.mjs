#!/usr/bin/env node
/**
 * W32 P5 / W33 P5: Aufruf der kurzen Bildcache-Rotprobe. Die Logik liegt in
 * scripts/lib/bildcache-rotprobe.mjs und ist Teil des Standard-Wellenlaufs.
 * Aufruf: node scripts/w32-p5-bildcache-kurz.mjs
 */
import fs from "node:fs";
import { fuehreBildcacheRotprobeAus } from "./lib/bildcache-rotprobe.mjs";

const OUT = "/tmp/w32-p5-bildcache-kurz.json";
const out = fuehreBildcacheRotprobeAus({ root: process.cwd(), env: process.env, out: OUT });
console.log(JSON.stringify(out, null, 2));
console.log(`Bericht: ${OUT}, ok=${out.ok}, Dauer ${out.dauerS} s`);
process.exitCode = out.ok ? 0 : 1;
