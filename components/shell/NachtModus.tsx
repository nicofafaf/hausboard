"use client";

/**
 * W6 P10: Abends dunkler. Setzt html[data-nacht="1"] zwischen 21:00 und 07:00
 * (Europe/Berlin) und alle 60 Sekunden neu. Die eigentliche Dimmung liegt in
 * nacht-modus.css; hier wird nur das Attribut gepflegt. Kein eigener Inhalt.
 *
 * W16 P4: Im Testmodus (nur Prüfserver, HAUSBOARD_TEST_DIALOGE=1, kommt als
 * Prop vom Server) ist der Nachtmodus auf Tag gepinnt (data-nacht="0"), damit
 * Läufe zu jeder Uhrzeit gleich sind. Ein Test kann das explizit umschalten:
 * localStorage["hausboard.test.nacht"] = "1" | "0" | "auto". "auto" folgt
 * wieder der Uhrzeit (für die Zeit-Simulation der Nacht-Tests). In Produktion
 * gibt es dieses Verhalten nicht; dort gilt immer die Uhrzeit.
 */
import { useEffect } from "react";
import { nachtAttribut } from "@/lib/time/nacht";
import "./nacht-modus.css";

export default function NachtModus({ testModus = false }: { testModus?: boolean }) {
  useEffect(() => {
    const apply = () => {
      let value: "1" | "0";
      if (testModus) {
        let wunsch: string | null = null;
        try {
          wunsch = window.localStorage.getItem("hausboard.test.nacht");
        } catch {
          // Ohne Speicher bleibt der gepinnte Tag-Look.
        }
        if (wunsch === "1") value = "1";
        else if (wunsch === "auto") value = nachtAttribut(new Date());
        else value = "0";
      } else {
        value = nachtAttribut(new Date());
      }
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
  }, [testModus]);

  return null;
}
