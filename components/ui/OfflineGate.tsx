"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Fehler, PrimaerKnopf } from "@/components/ui/hb";
import OfflineStreifen from "@/components/shell/OfflineStreifen";
import { istOfflineHuelle } from "@/lib/pwa/offline";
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

  // Die Fernbedienung zeigt ihren eigenen ruhigen Hinweis mit „Neu verbinden“
  // über dem gespiegelten TV-Bild, statt die Seite zu ersetzen.
  // Am TV zeigt TvNetzHinweis die Ansage in 28 px (der TV-Rahmen überschreibt
  // sonst diese Vollbild-Fläche) und lädt nach der Rückkehr die Daten neu.
  if (!offline || pathname === "/fernbedienung/steuern" || pathname.startsWith("/tv")) return null;

  // W6 P2: Start und Einkauf bleiben als letzter guter Stand stehen, darüber
  // nur ein ruhiger Streifen statt der vollen Fehlerfläche.
  if (istOfflineHuelle(pathname)) return <OfflineStreifen />;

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
              ? "Immer noch offline. Prüfe WLAN oder mobile Daten und versuche es erneut."
              : "Die App erreicht den Server nicht. Prüfe dein Netz und versuche es erneut."
          }
          action={
            <PrimaerKnopf type="button" onClick={retry}>
              Erneut versuchen
            </PrimaerKnopf>
          }
        />
      </div>
    </div>
  );
}
