/**
 * W32 P3 / W33 P3: Messung fuer Lock-Owner, Heartbeat und nur eigene Locks
 * entfernen. Die Messung wird sowohl vom Einzel-Messskript als auch als
 * fester Bestandteil des Wellenberichts (`lockHeartbeat` in uebersicht.json)
 * benutzt.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  PG_TEMPLATE_LOCK_HEARTBEAT_MS,
  PG_TEMPLATE_LOCK_MAX_MS,
  aktualisiereLockHeartbeat,
  gibLockFrei,
  istLockStale,
  leseLockOwner,
  raeumePgTemplatesAuf,
  schreibeLockOwner,
} from "./tv-check-env.mjs";

/** W33 P3: Kurzfassung der Messung fuer Bericht und Protokoll. */
export function lockHeartbeatKurz(ergebnis) {
  const herz = ergebnis?.heartbeat ?? null;
  const build = ergebnis?.build ?? null;
  const ok = Boolean(ergebnis?.ok);
  return {
    ok,
    deltaMs: Number.isFinite(Number(herz?.deltaMs)) ? Number(herz.deltaMs) : null,
    heartbeatVorher: herz?.vorher ?? null,
    heartbeatNachher: herz?.nachher ?? null,
    heartbeatMs: PG_TEMPLATE_LOCK_HEARTBEAT_MS,
    lockMaxMs: PG_TEMPLATE_LOCK_MAX_MS,
    buildDauerS: Number.isFinite(Number(build?.dauerS)) ? Number(build.dauerS) : null,
    ownerPid: herz?.pid ?? build?.ownerBeobachtet?.pid ?? null,
    ownerPidIstKind: build?.ownerBeobachtet?.pidIstKind ?? null,
    eigenOk: herz?.eigenOk ?? null,
    fremdOk: herz?.fremdOk ?? null,
    fremdUnveraendert: herz?.fremdUnveraendert ?? null,
    frischStale: ergebnis?.aufraeumen?.frischStale ?? null,
    altStale: ergebnis?.aufraeumen?.altStale ?? null,
  };
}

/**
 * Fuehrt die vollstaendige Messung aus:
 * 1. echter Template-Build in frischem Cache (Owner mit PID/Host/Token/Heartbeat),
 *    nach dem Build kein eigener Lock, 1 Template.
 * 2. Heartbeat: eigenes Token aktualisiert heartbeatAt, fremdes Token nicht.
 * 3. Freigabe/Aufraeumen: eigener Lock wird entfernt, fremder nicht; frische
 *    Heartbeats werden geschont, alte Locks entfernt.
 */
export async function messeLockHeartbeat({ root = process.cwd(), out = null } = {}) {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "w33-lock-cache-"));
  const t0 = Date.now();
  let ownerBeobachtet = null;
  let lockWaehrendBuild = null;
  let kindExit = null;
  let kindAusgabe = "";
  try {
    const modul = pathToFileURL(path.join(root, "scripts", "lib", "tv-check-env.mjs")).href;
    const code = `import { waermePgTemplateVor } from ${JSON.stringify(modul)}; const r = await waermePgTemplateVor(); console.log(JSON.stringify(r));`;
    const child = spawn(process.execPath, ["--input-type=module", "-e", code], {
      cwd: root,
      env: { ...process.env, HAUSBOARD_TV_DB_CACHE: cacheDir },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (b) => (kindAusgabe += b.toString("utf8")));
    child.stderr.on("data", (b) => (kindAusgabe += b.toString("utf8")));
    const ende = new Promise((resolve) => child.on("close", (codeWert) => resolve(codeWert)));
    while (child.exitCode === null) {
      let eintraege = [];
      try {
        eintraege = fs.readdirSync(cacheDir, { withFileTypes: true });
      } catch {
        eintraege = [];
      }
      for (const e of eintraege) {
        if (e.isDirectory() && e.name.startsWith("hausboard-tv-db-template-") && e.name.endsWith(".lock")) {
          const owner = leseLockOwner(path.join(cacheDir, e.name));
          if (owner) {
            lockWaehrendBuild = e.name;
            ownerBeobachtet = {
              ...owner,
              pidIstKind: owner.pid === child.pid,
              beobachtetMs: Date.now() - t0,
              lockName: e.name,
            };
          }
        }
      }
      if (ownerBeobachtet) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    kindExit = await ende;
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    // Kein Loeschen vor der Auswertung; unten wird der Cache aufgeraeumt.
  }
  const locksNachBuild = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && n.endsWith(".lock"))
    : [];
  const templatesNachBuild = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && !n.endsWith(".lock") && !n.includes(".alt-"))
    : [];
  const buildDauerS = Number(((Date.now() - t0) / 1000).toFixed(2));

  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), "w33-lock-test-"));
  let heartbeat = null;
  let freigabe = null;
  let aufraeumen = null;
  try {
    const jetzt = 1_000_000;
    const lock = path.join(testDir, "hausboard-tv-db-template-hb.lock");
    fs.mkdirSync(lock);
    schreibeLockOwner(lock, { token: "eigen", pid: 4242, jetzt });
    const vorher = leseLockOwner(lock);
    const eigenOk = aktualisiereLockHeartbeat(lock, "eigen", jetzt + PG_TEMPLATE_LOCK_HEARTBEAT_MS);
    const nachher = leseLockOwner(lock);
    const fremdOk = aktualisiereLockHeartbeat(lock, "fremd", jetzt + PG_TEMPLATE_LOCK_HEARTBEAT_MS);
    heartbeat = {
      pid: vorher.pid,
      host: vorher.host,
      token: vorher.token,
      vorher: vorher.heartbeatAt,
      nachher: nachher.heartbeatAt,
      deltaMs: nachher.heartbeatAt - vorher.heartbeatAt,
      eigenOk,
      fremdOk,
      fremdUnveraendert: leseLockOwner(lock).heartbeatAt === nachher.heartbeatAt,
    };

    const eigenLock = path.join(testDir, "hausboard-tv-db-template-eigen.lock");
    fs.mkdirSync(eigenLock);
    schreibeLockOwner(eigenLock, { token: "eigen" });
    const fremdLock = path.join(testDir, "hausboard-tv-db-template-fremd.lock");
    fs.mkdirSync(fremdLock);
    schreibeLockOwner(fremdLock, { token: "fremd" });
    const eigenEntfernt = gibLockFrei(eigenLock, "eigen");
    const fremdEntfernt = gibLockFrei(fremdLock, "eigen");
    freigabe = {
      eigenEntfernt,
      eigenNochDa: fs.existsSync(eigenLock),
      fremdEntfernt,
      fremdNochDa: fs.existsSync(fremdLock),
    };
    fs.rmSync(lock, { recursive: true, force: true });

    const basis = Date.now();
    const frisch = path.join(testDir, "hausboard-tv-db-template-frisch.lock");
    fs.mkdirSync(frisch);
    schreibeLockOwner(frisch, { token: "frisch", jetzt: basis - 1000 });
    const alt = path.join(testDir, "hausboard-tv-db-template-alt.lock");
    fs.mkdirSync(alt);
    schreibeLockOwner(alt, { token: "alt", jetzt: basis - PG_TEMPLATE_LOCK_MAX_MS - 1000 });
    const frischStale = istLockStale(frisch, basis);
    const altStale = istLockStale(alt, basis);
    const entfernt = raeumePgTemplatesAuf({ tmpDir: testDir, jetzt: basis });
    aufraeumen = {
      lockMaxMs: PG_TEMPLATE_LOCK_MAX_MS,
      frischStale,
      altStale,
      frischNochDa: fs.existsSync(frisch),
      altNochDa: fs.existsSync(alt),
      entfernt,
    };
    freigabe.fremdNochDaNachAufraeumen = fs.existsSync(fremdLock) || entfernt.includes("hausboard-tv-db-template-fremd.lock");
  } finally {
    fs.rmSync(testDir, { recursive: true, force: true });
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
  const ok =
    kindExit === 0 &&
    Boolean(ownerBeobachtet && ownerBeobachtet.pidIstKind && ownerBeobachtet.token && ownerBeobachtet.heartbeatAt > 0) &&
    locksNachBuild.length === 0 &&
    heartbeat?.eigenOk === true &&
    heartbeat?.nachher === heartbeat?.vorher + PG_TEMPLATE_LOCK_HEARTBEAT_MS &&
    heartbeat?.fremdOk === false &&
    heartbeat?.fremdUnveraendert === true &&
    freigabe?.eigenEntfernt === true &&
    freigabe?.eigenNochDa === false &&
    freigabe?.fremdEntfernt === false &&
    freigabe?.fremdNochDa === true &&
    aufraeumen?.frischStale === false &&
    aufraeumen?.altStale === true &&
    aufraeumen?.frischNochDa === true &&
    aufraeumen?.altNochDa === false;
  const ergebnis = {
    ok,
    zeit: new Date().toISOString(),
    build: {
      kindExit,
      dauerS: buildDauerS,
      ownerBeobachtet,
      lockWaehrendBuild,
      locksNachBuild,
      templatesNachBuild,
      ausgabeEnde: kindAusgabe.trim().split("\n").slice(-2).join(" | "),
    },
    heartbeat,
    freigabe,
    aufraeumen,
  };
  if (out) {
    try {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(ergebnis, null, 2));
    } catch {
      // Ein Protokoll-Schreibfehler darf die Messung nicht kippen.
    }
  }
  return ergebnis;
}
