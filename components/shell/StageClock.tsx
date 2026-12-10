"use client";

import { useEffect, useState } from "react";

function clockText(): string {
  return new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

/** Die Uhr im Kopf: erst nach der Hydration, damit Server und Client gleich starten. */
export default function StageClock() {
  const [clock, setClock] = useState<string | null>(null);

  useEffect(() => {
    setClock(clockText());
    const timer = window.setInterval(() => setClock(clockText()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <p className="stage__clock" aria-label="Uhrzeit">
      {clock ?? "--:--"}
    </p>
  );
}
