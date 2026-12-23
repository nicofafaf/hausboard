"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Fehler, PrimaerKnopf } from "@/components/ui/hb";
import "./OfflineGate.css";

/**
 * Runde 25: Bei fehlender Verbindung bleibt die App stehen und zeigt einen
 * ruhigen Fehlerzustand mit Ursache und nächstem Schritt, statt die
 * Browser-Fehlerseite zu öffnen.
 */
export default function OfflineGate() {
  const pathname = usePathname() ?? "/";
  const tv = pathname.startsWith("/tv");
  const [offline, setOffline] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = typeof navigator !== "undefined" && navigator.onLine === false;
      setOffline(next);
      if (!next) setTried(false);
    };
    sync();
    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, []);

  if (!offline) return null;

  const retry = () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setTried(true);
      return;
    }
    window.location.reload();
  };

  return (
    <div className={`offline-gate${tv ? " tvframe" : ""}`}>
      <div className="offline-gate__frame">
        <Fehler
          title="Keine Verbindung."
          text={
            tried
              ? "Immer noch offline. Prüfe WLAN oder mobile Daten – danach geht es hier weiter."
              : "Die App erreicht den Server gerade nicht. Prüfe dein Netz; sobald die Verbindung da ist, geht es weiter."
          }
          action={
            <PrimaerKnopf type="button" onClick={retry}>
              Nochmal
            </PrimaerKnopf>
          }
        />
      </div>
    </div>
  );
}
