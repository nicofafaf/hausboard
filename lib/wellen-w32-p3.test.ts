import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { PG_TEMPLATE_LOCK_HEARTBEAT_MS, PG_TEMPLATE_LOCK_MAX_MS, aktualisiereLockHeartbeat, gibLockFrei, istLockStale, leseLockOwner, raeumePgTemplatesAuf, schreibeLockOwner } from "../scripts/lib/tv-check-env.mjs";

function lockDir(tmp: string, name = "hausboard-tv-db-template-x.lock") {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

describe("W32 P3: Lock-Owner, Heartbeat und nur eigene Locks entfernen", () => {
  it("schreibt PID und Heartbeat und aktualisiert nur den eigenen Lock", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w32-p3-test-"));
    try {
      const lock = lockDir(tmp);
      const t0 = 1_000_000;
      const owner = schreibeLockOwner(lock, { token: "eigen", pid: 4242, host: "testhost", jetzt: t0 });
      expect(owner).toMatchObject({ token: "eigen", pid: 4242, host: "testhost", heartbeatAt: t0 });
      expect(leseLockOwner(lock)).toMatchObject({ token: "eigen", pid: 4242, heartbeatAt: t0 });
      expect(PG_TEMPLATE_LOCK_HEARTBEAT_MS).toBe(5000);
      expect(aktualisiereLockHeartbeat(lock, "fremd", t0 + 5000)).toBe(false);
      expect(leseLockOwner(lock).heartbeatAt).toBe(t0);
      expect(aktualisiereLockHeartbeat(lock, "eigen", t0 + 5000)).toBe(true);
      expect(leseLockOwner(lock).heartbeatAt).toBe(t0 + 5000);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("entfernt nur den eigenen Lock, nie einen fremden", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w32-p3-test-"));
    try {
      const lock = lockDir(tmp);
      schreibeLockOwner(lock, { token: "fremd", jetzt: Date.now() });
      expect(gibLockFrei(lock, "eigen")).toBe(false);
      expect(fs.existsSync(lock)).toBe(true);
      expect(gibLockFrei(lock, "fremd")).toBe(true);
      expect(fs.existsSync(lock)).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("schont frische Heartbeats und entfernt nur alte Locks", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w32-p3-test-"));
    try {
      const jetzt = Date.now();
      const frisch = lockDir(tmp, "hausboard-tv-db-template-frisch.lock");
      schreibeLockOwner(frisch, { token: "a", jetzt: jetzt - 1000 });
      const alt = lockDir(tmp, "hausboard-tv-db-template-alt.lock");
      schreibeLockOwner(alt, { token: "b", jetzt: jetzt - PG_TEMPLATE_LOCK_MAX_MS - 1000 });
      const ohneOwner = lockDir(tmp, "hausboard-tv-db-template-ohne.lock");
      const altZeit = new Date(jetzt - PG_TEMPLATE_LOCK_MAX_MS - 1000);
      fs.utimesSync(ohneOwner, altZeit, altZeit);
      expect(istLockStale(frisch, jetzt)).toBe(false);
      expect(istLockStale(alt, jetzt)).toBe(true);
      expect(istLockStale(ohneOwner, jetzt)).toBe(true);
      const entfernt = raeumePgTemplatesAuf({ tmpDir: tmp, jetzt });
      expect(fs.existsSync(frisch)).toBe(true);
      expect(fs.existsSync(alt)).toBe(false);
      expect(fs.existsSync(ohneOwner)).toBe(false);
      expect(entfernt).not.toContain("hausboard-tv-db-template-frisch.lock");
      expect(entfernt).toContain("hausboard-tv-db-template-alt.lock");
      expect(entfernt).toContain("hausboard-tv-db-template-ohne.lock");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
