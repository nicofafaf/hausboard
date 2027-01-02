"use client";

import { useEffect } from "react";
import { spracheImBrowser } from "@/lib/i18n/sprache";
import { setzeSprachmarke } from "@/lib/i18n/sprachmarke";

/**
 * W29 P1: Setzt nach der Hydration die tatsaechlich angewandte Sprache als
 * data-sprache am html-Element. Client-Komponenten starten sonst bis zum
 * useEffect mit Deutsch; Pruefungen koennen so auf die fertige Sprache warten.
 */
export default function SpracheMarke() {
  useEffect(() => {
    const setzen = () => {
      try {
        setzeSprachmarke(spracheImBrowser(), document.documentElement);
      } catch {
        // Ohne Dokument nichts zu markieren.
      }
    };
    setzen();
    window.addEventListener("hausboard:sprache", setzen);
    return () => window.removeEventListener("hausboard:sprache", setzen);
  }, []);
  return null;
}
