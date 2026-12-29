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
function configFor(pathname: string, search: string): HostConfig | null {
  if (pathname === "/tv" || pathname.startsWith("/tv/koppeln")) return null;
  // Die Lobby zeigt Code und QR selbst.
  if (pathname.startsWith("/tv/lobby")) return null;
  if (pathname.startsWith("/tv/activity")) return null;
  // KOPFGELD zeigt Code und QR in der eigenen Lobby.
  if (pathname.startsWith("/tv/kopfgeld")) return null;
  // NULLSTUNDE zeigt Code und QR in der eigenen Lobby.
  if (pathname.startsWith("/tv/nullstunde")) return null;
  // SCHWARZMARKT zeigt Code und QR in der eigenen Lobby.
  if (pathname.startsWith("/tv/schwarzmarkt")) return null;
  // FamilieParty verbindet über die neue Lobby (Code + QR dort).
  if (pathname.startsWith("/tv/familieparty")) return null;
  // Die ruhige Ansicht „Offen“ nennt alle Aufgaben auf einen Blick; der
  // Verbinden-Kasten unten rechts würde sonst die letzten Zeilen verdecken.
  if (pathname.startsWith("/tv/offen")) return null;
  if (pathname.startsWith("/tv/spiele")) return { context: "auto" };
  if (pathname.startsWith("/tv/buehne")) return { context: "buehne" };
  if (pathname.startsWith("/tv/erinnerung")) return { context: "erinnerung" };
  if (pathname.startsWith("/tv/zug")) return { context: "zug" };
  if (pathname.startsWith("/tv/")) return { context: "live" };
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
