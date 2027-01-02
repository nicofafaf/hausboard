/**
 * W15 P2: Kleiner Nebenläufigkeits-Pool für unabhängige Browser-Prüfungen.
 * Arbeitet die Einträge mit höchstens `limit` gleichzeitigen Arbeitern ab und
 * liefert die Ergebnisse in Eingabereihenfolge zurück.
 */
export async function pool(items, limit, worker) {
  const ergebnisse = new Array(items.length);
  let naechster = 0;
  const anzahl = Math.max(1, Math.min(limit, items.length));
  const arbeiter = Array.from({ length: anzahl }, async () => {
    for (;;) {
      const i = naechster;
      naechster += 1;
      if (i >= items.length) return;
      ergebnisse[i] = await worker(items[i], i);
    }
  });
  await Promise.all(arbeiter);
  return ergebnisse;
}

/**
 * W17 P2: Warteschlange für die teuren Service-Worker-Zustände (neue sw.js
 * schreiben, reg.update() anstoßen, Seite mit neuer Fassung neu laden).
 *
 * Im Wellenlauf läuft die Warteschlange im gemeinsamen SW-Proxy des
 * startSharedCheck()-Servers: FIFO, prozessübergreifend, ohne zusätzlichen
 * Startaufwand (nur zwei HTTP-Routen). Außerhalb des Wellenlaufs fällt sie auf
 * die Dateisperre zurück. Der Aufrufer hält die Warteschlange nur um den
 * kurzen Schreib-/Reload-Augenblick, nicht um das ganze Warten auf Banner oder
 * Offline-Runden. So überlappen die Läufe weiter und die Startzeit bleibt
 * unverändert.
 */
export async function mitSwWarteschlange(fn, { timeoutMs = 90000, maxHalteMs = 45000 } = {}) {
  const base =
    process.env.SW_QUEUE_BASE ||
    (process.env.HAUSBOARD_SHARED_CHECK === "1" ? process.env.SW_BASE : "");
  if (!base) {
    const { mitSwSperre } = await import("./sw-sperre.mjs");
    return mitSwSperre(fn, { timeoutMs: Math.min(timeoutMs, 15000) });
  }
  const id = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const LEASE_MS = Number(process.env.HAUSBOARD_SW_LEASE_MS) > 0 ? Number(process.env.HAUSBOARD_SW_LEASE_MS) : 30000;
  const halteGrenzeMs = Number.isFinite(Number(maxHalteMs)) && Number(maxHalteMs) > 0 ? Number(maxHalteMs) : 45000;
  let erhalten = false;
  let heartbeat = null;
  let haltStart = 0;
  const halteLease = () => {
    if (heartbeat) return;
    haltStart = Date.now();
    heartbeat = setInterval(() => {
      // W22 P1: Ein haengender Halter verliert die Lease nach maxHalteMs,
      // weil der Heartbeat aufhoert; danach bekommt der Naechste die Sperre.
      if (Date.now() - haltStart > halteGrenzeMs) {
        clearInterval(heartbeat);
        heartbeat = null;
        return;
      }
      fetch(`${base}/__sw/queue/heartbeat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, pid: process.pid }),
        signal: AbortSignal.timeout(10000),
      })
        .then((r) => {
          if (!r.ok) {
            clearInterval(heartbeat);
            heartbeat = null;
          }
        })
        .catch(() => undefined);
    }, Math.max(50, Math.floor(LEASE_MS / 3)));
    heartbeat.unref?.();
  };
  try {
    const res = await fetch(`${base}/__sw/queue/acquire`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, pid: process.pid, leaseMs: LEASE_MS }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    erhalten = true;
    halteLease();
  } catch (error) {
    // Ist der Queue-Endpunkt nicht erreichbar, bleibt die Dateisperre als
    // Rückfall; der Prüflauf bricht nicht an einem Infrastrukturfehler ab.
    console.error(
      `[sw-warteschlange] Server-Warteschlange nicht verfügbar (${String(error?.message ?? error).slice(0, 80)}); nutze Dateisperre.`,
    );
    const { mitSwSperre } = await import("./sw-sperre.mjs");
    return mitSwSperre(fn, { timeoutMs: Math.min(timeoutMs, 15000) });
  }
  try {
    return await fn();
  } finally {
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    if (erhalten) {
      await fetch(`${base}/__sw/queue/release`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
        signal: AbortSignal.timeout(15000),
      }).catch(() => undefined);
    }
  }
}
