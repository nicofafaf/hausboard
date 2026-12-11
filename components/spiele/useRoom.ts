"use client";

import { useEffect, useState } from "react";
import type { PublicRoom } from "@/lib/games/engine";

/**
 * Live-Stand eines Raums: SSE als Hauptweg, ein langsamer JSON-Abruf als
 * Sicherheitsnetz, falls ein Netz SSE blockiert.
 */
export function useRoom(
  code: string,
  view: "tv" | "play",
  initial: PublicRoom,
): PublicRoom {
  const [room, setRoom] = useState<PublicRoom>(initial);

  useEffect(() => {
    let closed = false;
    const source = new EventSource(`/api/spiele/${code}/events?view=${view}`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as PublicRoom;
        if (data && data.code) setRoom(data);
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/spiele/${code}/state?view=${view}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as PublicRoom;
        if (!closed && data && data.code) setRoom(data);
      } catch {
        // Netz weg – SSE versucht es weiter.
      }
    }, 1500);

    return () => {
      closed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [code, view]);

  return room;
}
