"use client";

import { useEffect, useState } from "react";

/** Die Adresse und ein Knopf. Sonst nichts. */
export default function CalendarAddress({ token }: { token: string }) {
  const path = `/api/kalender/${token}.ics`;
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const url = `${origin}${path}`;
  const webcal = url.replace(/^https?:\/\//, "webcal://");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="calendaraddress">
      <p className="calendaraddress__url">{url || path}</p>
      <div className="calendaraddress__actions">
        <button type="button" className="btn" onClick={copy}>
          {copied ? "Kopiert" : "Kopieren"}
        </button>
        <a className="btn btn--quiet" href={webcal}>
          Im Kalender öffnen
        </a>
      </div>
    </div>
  );
}
