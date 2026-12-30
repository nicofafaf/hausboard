"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import TvConnectStrip from "./TvConnectStrip";
import type { ConnectContext } from "@/lib/connect/code";

interface HostConfig {
  context: ConnectContext;
  roomCode?: string | null;
  game?: string | null;
}

/**
 * Ein gemeinsamer Ort für den Runden-Code am TV: entscheidet anhand der
 * TV-Seite, was gerade läuft (Activity, Spielrunde, Fernbedienung, Bühne,
 * Erinnerung, Zug). Die Seite selbst muss nichts weiter tun.
 */
function configFor(pathname: string, _search: string): HostConfig | null {
  // Runde 17: Der Verbinden-Kasten mit QR und Code steht nur auf /tv/koppeln
  // (eigene Seite mit großem QR). Auf keiner anderen TV-Seite liegt er über
  // Titeln, Karten oder Bildtexten.
  void pathname;
  void _search;
  return null;
}

export default function TvConnectHost() {
  const pathname = usePathname() ?? "";
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSearch(window.location.search);
  }, [pathname]);

  const config = configFor(pathname, search);
  if (!config) return null;
  return (
    <TvConnectStrip
      key={`${config.context}:${config.roomCode ?? ""}:${config.game ?? ""}`}
      context={config.context}
      roomCode={config.roomCode}
      game={config.game}
      inMain
    />
  );
}
