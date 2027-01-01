"use client";

/**
 * W6 P10: Abends dunkler. Setzt html[data-nacht="1"] zwischen 21:00 und 07:00
 * (Europe/Berlin) und alle 60 Sekunden neu. Die eigentliche Dimmung liegt in
 * nacht-modus.css; hier wird nur das Attribut gepflegt. Kein eigener Inhalt.
 */
import { useEffect } from "react";
import { nachtAttribut } from "@/lib/time/nacht";
import "./nacht-modus.css";

export default function NachtModus() {
  useEffect(() => {
    const apply = () => {
      const value = nachtAttribut(new Date());
      const root = document.documentElement;
      if (root.getAttribute("data-nacht") !== value) {
        root.setAttribute("data-nacht", value);
      }
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") apply();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
