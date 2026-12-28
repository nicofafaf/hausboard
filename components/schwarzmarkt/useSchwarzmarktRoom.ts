"use client";

import { useCallback, useEffect, useState } from "react";
import type { SmSicht } from "@/lib/schwarzmarkt/types";

/**
 * Live-Stand eines SCHWARZMARKT-Raums: SSE als Hauptweg, ein ruhiger JSON-Abruf
 * als Sicherheitsnetz. Ältere Stände (kleinere Revision) werden verworfen.
 * Die Sicht ist serverseitig getrennt: TV ohne Geheimnisse, Handy nur eigenes.
 */
export function useSchwarzmarktRoom<T extends SmSicht>(
  code: string,
  view: "tv" | "play",
  initial: T | null,
): {
  state: T | null;
  setState: (next: T | null) => void;
  ended: boolean;
  setEnded: (value: boolean) => void;
} {
  const [state, setStateRaw] = useState<T | null>(initial);
  const [ended, setEnded] = useState(false);

  const setState = useCallback((next: T | null) => {
    if (!next) {
      setStateRaw(null);
      return;
    }
    setEnded(false);
    setStateRaw((previous) => {
      if (!previous) return next;
      if (next.code === previous.code && next.revision < previous.revision) return previous;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!code) return;
    setEnded(false);
    let closed = false;
    const source = new EventSource(`/api/schwarzmarkt/${code}/events?view=${view}`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as unknown;
        if (!data || typeof data !== "object") return;
        if ("type" in data) {
          const typ = (data as { type?: string }).type;
          if (typ === "ended") {
            setEnded(true);
            return;
          }
          if (typ === "ping") return;
        }
        setState(data as T);
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/schwarzmarkt/${code}/state?view=${view}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!closed) setEnded(true);
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as T;
        if (!closed) setState(data);
      } catch {
        // Netz weg – SSE versucht es weiter.
      }
    }, 1000);

    return () => {
      closed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [code, setState, view]);

  return { state, setState, ended, setEnded };
}
