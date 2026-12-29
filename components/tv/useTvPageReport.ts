"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { abonniereTvBuehne } from "@/lib/tv/buehneClient";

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
    const reportId = window.setInterval(() => void send(), REPORT_MS);
    const abmelden = abonniereTvBuehne((data) => {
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
    }, POLL_MS);
    return () => {
      window.clearInterval(reportId);
      abmelden();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, router]);

  return { screenOn };
}
