"use client";

/**
 * W6 P2: Ruhiger Offline-Streifen für Start und Einkauf, wenn der letzte
 * gute Stand aus dem Cache sichtbar bleibt.
 */
import { OFFLINE_RETRY, OFFLINE_TEXT } from "@/lib/pwa/offline";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./offline-streifen.css";

export default function OfflineStreifen() {
  const s = sFuer(useSprache());
  return (
    <div className="offstreif" role="status" aria-live="polite" data-offline-streifen>
      <span className="offstreif__text">{s(OFFLINE_TEXT)}</span>
      <button
        type="button"
        className="offstreif__btn"
        data-offline-erneut
        onClick={() => window.location.reload()}
      >
        {s(OFFLINE_RETRY)}
      </button>
    </div>
  );
}
