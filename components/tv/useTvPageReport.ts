"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { isTvMirrorFrame } from "@/lib/tv/mirrorFrame";

const REPORT_MS = 1000;
const POLL_MS = 400;

/**
 * Meldet eine eigene TV-Seite (/tv/muell, /tv/sonntag) genauso an die
 * Fernbedienung wie die Bühne: Titel, Hinweis, Ton, Pause, Bildschirm. So
 * steht die Seite in der Vorschau am Handy. Jede neue Fernbedienungs-Eingabe
 * führt zurück zur Bühne.
 */
export function useTvPageReport(
  stage: string,
  title: string,
  hint: string,
): { screenOn: boolean } {
  const router = useRouter();
  const titleRef = useRef(title);
  const hintRef = useRef(hint);
  const remoteRef = useRef({ volume: 6, paused: false, screenOn: true });
  const [screenOn, setScreenOn] = useState(true);
  const seqRef = useRef<number | null>(null);
  const seenStage = useRef(false);

  const send = async () => {
    if (isTvMirrorFrame()) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    try {
      await fetch("/api/tv/remote/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          report: {
            stage,
            title: titleRef.current.slice(0, 200),
            hint: hintRef.current.slice(0, 240),
            volume: remoteRef.current.volume,
            paused: remoteRef.current.paused,
            screenOn: remoteRef.current.screenOn,
          },
        }),
        cache: "no-store",
      });
    } catch {
      // Kein Netz: der nächste Herzschlag versucht es wieder.
    }
  };

  // Neuer Titel oder Hinweis (z. B. anderer Sonntagsschritt): sofort melden.
  useEffect(() => {
    titleRef.current = title;
    hintRef.current = hint;
    void send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, hint]);

  useEffect(() => {
    let alive = true;
    const reportId = window.setInterval(() => void send(), REPORT_MS);
    const tick = async () => {
      if (isTvMirrorFrame()) return;
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          stage?: string;
          remote?: { seq?: number; mode?: string; volume?: number; paused?: boolean; screenOn?: boolean };
        };
        if (!alive) return;
        const remote = data.remote;
        if (remote?.mode === "start") return;
        if (remote) {
          remoteRef.current = {
            volume: typeof remote.volume === "number" ? remote.volume : 6,
            paused: remote.paused === true,
            screenOn: remote.screenOn !== false,
          };
          setScreenOn(remoteRef.current.screenOn);
        }
        if (data.stage === stage) seenStage.current = true;
        else if (seenStage.current) {
          router.push("/tv/buehne");
          return;
        }
        const seq = typeof remote?.seq === "number" ? remote.seq : null;
        if (seq === null) return;
        if (seqRef.current === null) {
          seqRef.current = seq;
          return;
        }
        if (seq !== seqRef.current) {
          router.push("/tv/buehne");
        }
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    void tick();
    const pollId = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(reportId);
      window.clearInterval(pollId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, router]);

  return { screenOn };
}
