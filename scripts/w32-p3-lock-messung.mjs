#!/usr/bin/env node
/**
 * W32 P3 / W33 P3: Messung fuer Lock-Owner, Heartbeat und nur eigene Locks
 * entfernen. Die Logik liegt in scripts/lib/lock-heartbeat.mjs und ist Teil
 * des Wellenberichts (`lockHeartbeat`).
 * Aufruf: node scripts/w32-p3-lock-messung.mjs
 */
import { BUILD_HEARTBEAT_EINZEL_ANZAHL, messeLockHeartbeat } from "./lib/lock-heartbeat.mjs";

const OUT = "/tmp/w32-p3-lock.json";
const out = await messeLockHeartbeat({
  root: process.cwd(),
  out: OUT,
  anzahlBuildsProStufe: BUILD_HEARTBEAT_EINZEL_ANZAHL,
});
console.log(JSON.stringify(out, null, 2));
console.log(`Bericht: ${OUT}, ok=${out.ok}`);
process.exitCode = out.ok ? 0 : 1;
