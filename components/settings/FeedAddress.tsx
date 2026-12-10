"use client";

import { useEffect, useState } from "react";

/** Kalender-Adresse als Block: antippen oder kopieren, kein nackter Link. */
export default function FeedAddress({ token }: { token: string }) {
  const path = `/api/muell/abo/${token}`;
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const url = `${origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ohne Zwischenablage markiert der Fokus den Text zum Kopieren.
      const input = document.getElementById("waste-feed-url") as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }
  }

  return (
    <div className="feedaddress">
      <input
        id="waste-feed-url"
        className="feedaddress__input"
        value={url}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        aria-label="Kalender-Adresse"
      />
      <button type="button" className="btn" onClick={copy}>
        {copied ? "Kopiert" : "Kopieren"}
      </button>
    </div>
  );
}
