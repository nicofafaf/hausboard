"use client";

/**
 * W6 P12: Sprache DE/EN umschalten. Setzt nur das eigene Cookie
 * `hausboard.sprache` und lädt die Seite ruhig neu (router.refresh).
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SPRACHE_COOKIE, SPRACHE_COOKIE_MAX_AGE, t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import "./store.css";

export default function SpracheSchalter({ sprache }: { sprache: Sprache }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function waehle(next: Sprache) {
    if (next === sprache || busy) return;
    setBusy(true);
    try {
      document.cookie = `${SPRACHE_COOKIE}=${next}; path=/; max-age=${SPRACHE_COOKIE_MAX_AGE}; samesite=lax`;
    } catch {
      // Ohne Cookie bleibt die Vorgabe Deutsch.
    }
    router.refresh();
    window.setTimeout(() => setBusy(false), 600);
  }

  const label = t(sprache, "sprache.titel");
  return (
    <div className="store__sprache" data-sprache-schalter role="group" aria-label={label}>
      <span className="store__sprache-label">{label}</span>
      <div className="store__seg">
        {(["de", "en"] as const).map((code) => (
          <button
            key={code}
            type="button"
            className={code === sprache ? "store__seg-btn is-active" : "store__seg-btn"}
            data-sprache-option={code}
            aria-pressed={code === sprache}
            disabled={busy}
            onClick={() => waehle(code)}
          >
            {t(sprache, `sprache.${code}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
