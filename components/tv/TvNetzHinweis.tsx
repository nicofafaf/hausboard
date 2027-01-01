"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-netz.css";

const TAKT_MS = 2500;

/**
 * Netz-Hinweis am TV: Ist die Verbindung zum Server weg, zeigt jede TV-Seite
 * (außer /tv/koppeln, das seinen eigenen Zustand hat) eine klare Ansage in
 * 28 px. Sobald der Server wieder antwortet, verschwindet sie von selbst und
 * die Serverdaten werden neu geladen – ohne Neuladen der Seite.
 */
export default function TvNetzHinweis() {
  const s = sFuer(useSprache());
  const router = useRouter();
  const pathname = usePathname() ?? "/tv";
  const [weg, setWeg] = useState(false);
  const wegRef = useRef(false);
  const pruefLaeuft = useRef(false);

  useEffect(() => {
    let alive = true;
    const pruefen = async () => {
      if (pruefLaeuft.current) return;
      pruefLaeuft.current = true;
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (!alive) return;
        if (!res.ok) {
          if (!wegRef.current) {
            wegRef.current = true;
            setWeg(true);
          }
        } else if (wegRef.current) {
          wegRef.current = false;
          setWeg(false);
          router.refresh();
        }
      } catch {
        if (alive && !wegRef.current) {
          wegRef.current = true;
          setWeg(true);
        }
      } finally {
        pruefLaeuft.current = false;
      }
    };
    const onOffline = () => {
      if (!wegRef.current) {
        wegRef.current = true;
        setWeg(true);
      }
    };
    const onOnline = () => void pruefen();
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    const id = window.setInterval(() => void pruefen(), TAKT_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [router]);

  if (!weg || pathname === "/tv/koppeln") return null;
  return (
    <div className="tvnetz" role="alert" data-tv-netz="offline">
      <span className="tvnetz__punkt" aria-hidden="true" />
      <p className="tvnetz__text">{s("Keine Verbindung. Der Fernseher versucht es weiter.")}</p>
    </div>
  );
}
