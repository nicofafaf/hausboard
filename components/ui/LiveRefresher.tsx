"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Live-Aktualisierung: lauscht auf den SSE-Stream und lädt die Serverdaten neu,
 * damit ein zweiter Bildschirm denselben Stand zeigt.
 */
export default function LiveRefresher() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;

    try {
      source = new EventSource("/api/events");
    } catch {
      return;
    }

    const scheduleRefresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 250);
    };

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string };
        if (payload.type === "change") scheduleRefresh();
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };

    return () => {
      if (timer.current) clearTimeout(timer.current);
      source?.close();
    };
  }, [router]);

  return null;
}
