"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { isStartCard, isTvMirrorPath, startCard } from "@/lib/tv/startCards";
import { isTvMirrorFrame } from "@/lib/tv/mirrorFrame";

const POLL_MS = 150;

interface RemoteNavView {
  seq?: number;
  mode?: string;
  nav?: string | null;
}

/**
 * Brücke zwischen Handy und TV: Der TV liest die letzte Navigationsanweisung
 * (Karte öffnen, Start, Zurück) und führt sie auf jeder /tv-Seite aus. Jede
 * Fernbedienungs-Eingabe gilt zugleich als Bedienung für den Ruhebildschirm.
 */
export default function TvRemoteBridge() {
  const router = useRouter();
  const pathname = usePathname() ?? "/tv";
  const lastSeq = useRef<number | null>(null);
  const pathRef = useRef(pathname);
  // Kleiner Verlauf nur für „Zurück“: Unterseite -> Karte -> Start.
  const pathStack = useRef<string[]>([pathname]);

  useEffect(() => {
    pathRef.current = pathname;
    const stack = pathStack.current;
    if (stack[stack.length - 1] !== pathname) stack.push(pathname);
  }, [pathname]);

  useEffect(() => {
    if (isTvMirrorFrame()) return;
    let alive = true;
    let inflight = false;
    const tick = async () => {
      if (document.visibilityState !== "visible" || inflight) return;
      inflight = true;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { remote?: RemoteNavView };
        if (!alive) return;
        const remote = data.remote;
        if (!remote || typeof remote.seq !== "number") return;
        if (lastSeq.current === null) {
          lastSeq.current = remote.seq;
          return;
        }
        if (remote.seq === lastSeq.current) return;
        lastSeq.current = remote.seq;
        window.dispatchEvent(new Event("tv-activity"));
        if (remote.mode !== "start" || !remote.nav) return;

        if (remote.nav.startsWith("open:")) {
          const card = remote.nav.slice(5);
          if (!isStartCard(card)) return;
          const href = startCard(card).href;
          if (pathRef.current !== href) router.push(href);
          return;
        }
        if (remote.nav.startsWith("goto:")) {
          const href = remote.nav.slice(5);
          if (isTvMirrorPath(href) && pathRef.current !== href) router.push(href);
          return;
        }
        if (remote.nav === "start") {
          pathStack.current = ["/tv"];
          if (pathRef.current !== "/tv") router.push("/tv");
          return;
        }
        if (remote.nav === "back") {
          // Zurück geht eine Stufe zurück: Unterseite -> Karte -> Start.
          if (pathRef.current === "/tv") return;
          const stack = pathStack.current;
          if (stack[stack.length - 1] === pathRef.current) stack.pop();
          const prev = stack[stack.length - 1] ?? "/tv";
          if (prev === pathRef.current) {
            if (prev !== "/tv") router.push("/tv");
            return;
          }
          router.push(prev);
          return;
        }
      } catch {
        // Kein Netz: nächster Versuch.
      } finally {
        inflight = false;
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [router]);

  return null;
}
