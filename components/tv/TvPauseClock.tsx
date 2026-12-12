"use client";

import { useEffect, useState } from "react";

/** Die Uhr auf der Pause-Bühne: läuft mit, ohne die Seite neu zu laden. */
export default function TvPauseClock() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const tick = () =>
      setTime(
        new Intl.DateTimeFormat("de-DE", {
          timeZone: "Europe/Berlin",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <p className="tvb__clock" aria-live="off">
      {time ?? "\u00a0"}
    </p>
  );
}
