"use client";

import { useEffect, useState } from "react";
import { Icon, PrimaerKnopf } from "@/components/ui/hb";

/** Kalender-Adresse kopieren, kein nackter Link. */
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
      setCopied(false);
    }
  }

  return (
    <div className="feedaddress">
      <p className="feedaddress__label">Kalender-Link</p>
      <PrimaerKnopf type="button" onClick={copy} aria-label="Kalender-Link kopieren">
        <Icon name={copied ? "check" : "link"} size={18} /> {copied ? "Kopiert" : "Kopieren"}
      </PrimaerKnopf>
    </div>
  );
}
