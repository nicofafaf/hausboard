import { describe, expect, it } from "vitest";
import http from "node:http";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { createSwWarteschlange } from "../scripts/lib/sw-warteschlange.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { mitSwWarteschlange } from "../scripts/lib/pool.mjs";

describe("W23 P4: Heartbeat und max. Haltezeit end-to-end", () => {
  it("laesst einen haengenden Halter mit laufendem Heartbeat nach maxHalteMs los und gibt die Queue frei", async () => {
    const leaseMs = 600;
    const q = createSwWarteschlange({ leaseMs });
    const timer = setInterval(() => q.pruefe(), 50);
    const server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let d: Record<string, unknown> = {};
        try { d = JSON.parse(body); } catch {}
        if (req.url === "/__sw/queue/acquire") {
          const antwort = (s: number) => { if (!res.writableEnded) { res.writeHead(s, { "content-type": "application/json" }); res.end("{}"); } };
          const r = q.erwerben(String(d.id), Number(d.pid), antwort);
          if (r === "wartet") res.on("close", () => { if (!res.writableEnded) q.entfernen(String(d.id)); });
        } else if (req.url === "/__sw/queue/heartbeat") {
          const ok = q.verlaengern(String(d.id), Number(d.pid));
          res.writeHead(ok ? 200 : 409); res.end("{}");
        } else {
          q.freigeben(String(d.id)); res.writeHead(200); res.end("{}");
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;
    const alt = { base: process.env.SW_QUEUE_BASE, lease: process.env.HAUSBOARD_SW_LEASE_MS };
    process.env.SW_QUEUE_BASE = `http://127.0.0.1:${port}`;
    process.env.HAUSBOARD_SW_LEASE_MS = String(leaseMs);
    try {
      // Haengender Halter: Heartbeat laeuft bis maxHalteMs, danach verfaellt die Lease.
      const halter = mitSwWarteschlange(() => new Promise(() => {}), { maxHalteMs: 800, timeoutMs: 5000 }).catch(() => undefined);
      await new Promise((r) => setTimeout(r, 250));
      expect(q.status().besetzt).not.toBeNull();
      const start = Date.now();
      let fertig = false;
      const warte = mitSwWarteschlange(async () => { fertig = true; }, { maxHalteMs: 500, timeoutMs: 5000 });
      await new Promise((r) => setTimeout(r, 700));
      const vorher = fertig;
      await warte;
      const dauer = Date.now() - start;
      expect(vorher).toBe(false);
      expect(fertig).toBe(true);
      expect(dauer).toBeGreaterThanOrEqual(600);
      void halter;
    } finally {
      if (alt.base === undefined) delete process.env.SW_QUEUE_BASE; else process.env.SW_QUEUE_BASE = alt.base;
      if (alt.lease === undefined) delete process.env.HAUSBOARD_SW_LEASE_MS; else process.env.HAUSBOARD_SW_LEASE_MS = alt.lease;
      clearInterval(timer);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 15000);
});
