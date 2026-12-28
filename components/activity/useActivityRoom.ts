"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicActivityState } from "@/lib/activity/engine";

/**
 * Live-Stand eines Activity-Raums: SSE als Hauptweg, ein langsamer JSON-Abruf
 * als Sicherheitsnetz (wie bei den bestehenden Spielen). Der TV-Kanal enthält
 * nie den Begriff; der Handy-Kanal liefert ihn nur der darstellenden Person.
 */
export function useActivityRoom(
  code: string,
  view: "tv" | "play",
  initial: PublicActivityState | null,
): { room: PublicActivityState | null; setRoom: (room: PublicActivityState | null) => void } {
  const [room, setRoom] = useState<PublicActivityState | null>(initial);

  // SSE ist schneller als der JSON-Abruf. Eine verspätet eintreffende
  // Antwort mit älterem Serverzeitstempel darf einen neueren Stand (z. B.
  // während des Laufs) nicht wieder überschreiben.
  const applyRoom = useCallback((next: PublicActivityState | null) => {
    if (!next || !next.code) return;
    setRoom((previous) => {
      if (!previous) return next;
      const prevNow = typeof previous.now === "number" ? previous.now : 0;
      const nextNow = typeof next.now === "number" ? next.now : 0;
      if (next.code === previous.code && nextNow < prevNow) return previous;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!code) return;
    let closed = false;
    const source = new EventSource(`/api/activity/${code}/events?view=${view}`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as PublicActivityState;
        applyRoom(data);
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/activity/${code}/state?view=${view}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as PublicActivityState;
        if (!closed) applyRoom(data);
      } catch {
        // Netz weg – SSE versucht es weiter.
      }
    }, 1500);

    return () => {
      closed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [applyRoom, code, view]);

  return { room, setRoom: applyRoom };
}

/**
 * TV vor dem Start: solange es keinen Raum gibt, fragt der Fernseher leise
 * nach dem jüngsten Raum. Sobald das Handy eine Runde eröffnet, erscheint sie.
 */
export function useLatestActivityRoom(
  initialCode: string | null,
  initial: PublicActivityState | null,
): { room: PublicActivityState | null; setRoom: (room: PublicActivityState | null) => void } {
  const [code, setCode] = useState<string | null>(initialCode);
  const codeRef = useRef<string | null>(initialCode);
  const { room, setRoom } = useActivityRoom(code ?? "", "tv", initial);

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  // Immer am jüngsten Raum bleiben: auch wenn der TV schon eine alte Lobby
  // zeigt und das Handy eine neue Runde eröffnet, wechselt er ruhig mit.
  useEffect(() => {
    let closed = false;
    const poll = async () => {
      try {
        const response = await fetch("/api/activity/latest?view=tv", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PublicActivityState | null;
        if (!closed && data && data.code && data.code !== codeRef.current) {
          codeRef.current = data.code;
          setRoom(data);
          setCode(data.code);
        }
      } catch {
        // Kein Raum erreichbar – im nächsten Takt erneut.
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 2000);
    return () => {
      closed = true;
      window.clearInterval(id);
    };
  }, [setRoom]);

  return { room, setRoom };
}
