"use client";

import { useEffect } from "react";

/**
 * Gibt dem Fernseher beim Öffnen einer /tv-Seite leise sein Geräte-Cookie
 * (`hausboard_tv`, 180 Tage). Ohne diesen Aufruf wäre ein frischer TV-Browser
 * nur anonymer Zuschauer und könnte den Gastschalter nicht bedienen.
 * Ein vorhandenes Geräte-Cookie bleibt unberührt (POST ist idempotent).
 */
export default function TvDeviceKopplung() {
  useEffect(() => {
    void fetch("/api/tv/geraet", { method: "POST", cache: "no-store", keepalive: true }).catch(() => undefined);
  }, []);
  return null;
}
