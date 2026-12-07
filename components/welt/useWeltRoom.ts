"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicWeltState } from "@/lib/spielewelt/engine";

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)]!);
}

/**
 * Live-Stand der Spielewelt: SSE als Hauptweg, JSON-Abruf als Sicherheitsnetz
 * (wie bei den bestehenden Spielen) und eine kleine Rundlaufmessung alle 5 s.
 */
export function useWeltRoom(
  code: string,
  view: "tv" | "play",
  initial: PublicWeltState,
  meId: string | null,
) {
  const [room, setRoom] = useState<PublicWeltState>(initial);
  const [rtt, setRtt] = useState<number | null>(null);
  const samples = useRef<number[]>([]);

  useEffect(() => {
    let closed = false;
    const query = meId ? `&me=${encodeURIComponent(meId)}` : "";
    const source = new EventSource(`/api/welt/${code}/events?view=${view}${query}`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as PublicWeltState;
        if (data && data.code) setRoom(data);
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/welt/${code}/state?view=${view}${query}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as PublicWeltState;
        if (!closed && data && data.code) setRoom(data);
      } catch {
        // Netz weg – SSE versucht es weiter.
      }
    }, 4000);

    const ping = async () => {
      const started = performance.now();
      try {
        const response = await fetch(`/api/welt/${code}/ping?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const value = performance.now() - started;
        samples.current = [...samples.current.slice(-4), value];
        if (!closed) setRtt(median(samples.current));
      } catch {
        // Kein Messwert ist besser als ein falscher.
      }
    };
    void ping();
    const pinger = window.setInterval(ping, 5000);

    return () => {
      closed = true;
      source.close();
      window.clearInterval(poll);
      window.clearInterval(pinger);
    };
  }, [code, view, meId]);

  return { room, rtt, setRoom };
}
