"use client";

/**
 * W6 P2: Ruhiger Offline-Streifen für Start und Einkauf, wenn der letzte
 * gute Stand aus dem Cache sichtbar bleibt.
 */
import { OFFLINE_RETRY, OFFLINE_TEXT } from "@/lib/pwa/offline";
import "./offline-streifen.css";

export default function OfflineStreifen() {
  return (
    <div className="offstreif" role="status" aria-live="polite" data-offline-streifen>
      <span className="offstreif__text">{OFFLINE_TEXT}</span>
      <button
        type="button"
        className="offstreif__btn"
        data-offline-erneut
        onClick={() => window.location.reload()}
      >
        {OFFLINE_RETRY}
      </button>
    </div>
  );
}
