"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface GuestAntwort {
  ok?: boolean;
  guestControl?: boolean;
  error?: string;
}

export interface GuestControl {
  /** null = noch nicht geladen. */
  erlaubt: boolean | null;
  busy: boolean;
  fehler: string | null;
  /** Sperrt oder erlaubt die Steuerung für Gäste. */
  umschalten: (allow: boolean) => Promise<void>;
}

/**
 * Der Gastschalter (Setting tv.guestControl) für Fernbedienung und TV:
 * liest den Zustand über GET /api/tv/remote/guest und schreibt ihn über POST.
 * Auf dem TV fragt der Haken im Takt nach, damit eine Freigabe am Handy
 * sofort am Fernseher steht; die Fernbedienung bekommt den ersten Zustand
 * vom Server mitgegeben.
 */
export function useGuestControl(options: { initial?: boolean; pollMs?: number } = {}): GuestControl {
  const { initial, pollMs = 0 } = options;
  const [erlaubt, setErlaubt] = useState<boolean | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const busyRef = useRef(false);
  // Zählt Umschaltvorgänge: eine Abfrage, die davor begann, darf ihr altes
  // Ergebnis nicht mehr übernehmen.
  const standRef = useRef(0);

  const laden = useCallback(async () => {
    const stand = standRef.current;
    try {
      const res = await fetch("/api/tv/remote/guest", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as GuestAntwort | null;
      if (typeof data?.guestControl === "boolean" && standRef.current === stand) {
        setErlaubt(data.guestControl);
      }
    } catch {
      // Kein Netz: der nächste Takt versucht es erneut.
    }
  }, []);

  useEffect(() => {
    if (pollMs <= 0) return;
    void laden();
    const id = window.setInterval(() => void laden(), pollMs);
    return () => window.clearInterval(id);
  }, [pollMs, laden]);

  const umschalten = useCallback(async (allow: boolean) => {
    if (busyRef.current) return;
    busyRef.current = true;
    standRef.current += 1;
    setBusy(true);
    setFehler(null);
    try {
      const res = await fetch("/api/tv/remote/guest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allow }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as GuestAntwort | null;
      if (!res.ok || typeof data?.guestControl !== "boolean") {
        setFehler(data?.error ?? "Das hat nicht geklappt. Versuche es erneut.");
        return;
      }
      setErlaubt(data.guestControl);
    } catch {
      setFehler("Keine Verbindung. Prüfe dein Netz und versuche es erneut.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  return { erlaubt, busy, fehler, umschalten };
}
