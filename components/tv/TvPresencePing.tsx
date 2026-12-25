"use client";

import { useEffect } from "react";

/** Alle 20 Sekunden ein leises Lebenszeichen – nur solange der TV sichtbar ist. */
const PING_MS = 20_000;

export default function TvPresencePing() {
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState === "hidden") return;
      void fetch("/api/tv/praesenz", { method: "POST", cache: "no-store" }).catch(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, PING_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
