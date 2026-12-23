"use client";

import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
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
        <PrimaerKnopf type="button" onClick={copy}>
          <Icon name={copied ? "check" : "link"} size={18} /> {copied ? "Kopiert" : "Kopieren"}
        </PrimaerKnopf>
        <SekundaerKnopf href={webcal}>
          <Icon name="calendar" size={18} /> Im Kalender öffnen
        </SekundaerKnopf>
      </div>
    </div>
  );
}
