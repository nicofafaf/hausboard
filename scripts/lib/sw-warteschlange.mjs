/**
 * W19 P3: FIFO-Warteschlange für die SW-Schreib-/Reload-Fenster mit Lease.
 *
 * Ein Halter muss die Lease per Heartbeat verlängern. Läuft sie ab oder ist
 * sein Prozess nicht mehr am Leben, wird der Halter verworfen und der nächste
 * Wartende bekommt die Warteschlange. So blockiert ein hängender oder toter
 * Halter keinen Folgelauf mehr.
 */
export function createSwWarteschlange({ leaseMs = 30000, now = () => Date.now(), istPidLebendig = standardPidLebendig } = {}) {
  let besetzt = null; // { id, pid, leaseBis }
  const wartend = [];

  function naechster() {
    while (wartend.length > 0) {
      const e = wartend.shift();
      besetzt = { id: e.id, pid: e.pid, leaseBis: now() + leaseMs };
      e.antwort(200);
      return;
    }
    besetzt = null;
  }

  function pruefe() {
    if (!besetzt) return;
    const tot = besetzt.pid != null && !istPidLebendig(besetzt.pid);
    if (tot || now() > besetzt.leaseBis) {
      besetzt = null;
      naechster();
    }
  }

  return {
    erwerben(id, pid, antwort) {
      pruefe();
      if (!besetzt || besetzt.id === id) {
        besetzt = { id, pid: pid ?? null, leaseBis: now() + leaseMs };
        antwort(200);
        return "erteilt";
      }
      wartend.push({ id, pid: pid ?? null, antwort });
      return "wartet";
    },
    verlaengern(id, pid) {
      if (!besetzt || besetzt.id !== id) return false;
      if (pid != null && !istPidLebendig(pid)) {
        besetzt = null;
        naechster();
        return false;
      }
      besetzt.leaseBis = now() + leaseMs;
      return true;
    },
    freigeben(id) {
      if (!besetzt || besetzt.id !== id) {
        const idx = wartend.findIndex((w) => w.id === id);
        if (idx >= 0) wartend.splice(idx, 1);
        return;
      }
      besetzt = null;
      naechster();
    },
    entfernen(id) {
      const idx = wartend.findIndex((w) => w.id === id);
      if (idx >= 0) wartend.splice(idx, 1);
      if (besetzt && besetzt.id === id) {
        besetzt = null;
        naechster();
      }
    },
    pruefe,
    status() {
      return {
        besetzt: besetzt?.id ?? null,
        pid: besetzt?.pid ?? null,
        leaseBis: besetzt?.leaseBis ?? null,
        wartend: wartend.map((w) => w.id),
        leaseMs,
      };
    },
  };
}

function standardPidLebendig(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}
