"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isStartCard, isTvMirrorPath, startCard } from "@/lib/tv/startCards";
import { abonniereTvBuehne } from "@/lib/tv/buehneClient";

const POLL_MS = 150;

interface RemoteNavView {
  seq?: number;
  mode?: string;
  nav?: string | null;
  taskId?: string | null;
  taskTitle?: string | null;
  taskMeta?: string | null;
}

interface TvAufgabe {
  titel: string;
  meta: string | null;
}

/**
 * Brücke zwischen Handy und TV: Der TV liest die letzte Navigationsanweisung
 * (Karte öffnen, Start, Zurück, Aufgabe zeigen) und führt sie auf jeder
 * /tv-Seite aus. Jede Fernbedienungs-Eingabe gilt zugleich als Bedienung für
 * den Ruhebildschirm.
 *
 * „Aufgabe am TV zeigen“ legt die gewählte Aufgabe als ruhige Karte über den
 * Bildschirm (Titel 56 px, Meta 28 px). Die nächste Navigation schließt sie.
 */
export default function TvRemoteBridge() {
  const router = useRouter();
  const pathname = usePathname() ?? "/tv";
  const lastSeq = useRef<number | null>(null);
  const pathRef = useRef(pathname);
  // Kleiner Verlauf nur für „Zurück“: Unterseite -> Karte -> Start.
  const pathStack = useRef<string[]>([pathname]);
  const [aufgabe, setAufgabe] = useState<TvAufgabe | null>(null);

  useEffect(() => {
    pathRef.current = pathname;
    const stack = pathStack.current;
    if (stack[stack.length - 1] !== pathname) stack.push(pathname);
  }, [pathname]);

  // Eigener Wechsel der Seite (Navigation) schließt die Aufgabenkarte.
  useEffect(() => {
    setAufgabe(null);
  }, [pathname]);

  useEffect(() => {
    return abonniereTvBuehne((data) => {
      const remote = data.remote as RemoteNavView | undefined;
      if (!remote || typeof remote.seq !== "number") return;
      if (lastSeq.current === null) {
        lastSeq.current = remote.seq;
        return;
      }
      if (remote.seq === lastSeq.current) return;
      lastSeq.current = remote.seq;
      window.dispatchEvent(new Event("tv-activity"));
      // Aufgabe zeigen: Karte über dem Bildschirm; jede Navigation schließt sie.
      if (remote.taskId && remote.taskTitle) {
        setAufgabe({ titel: remote.taskTitle, meta: remote.taskMeta ?? null });
      } else {
        setAufgabe(null);
      }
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
    }, POLL_MS);
  }, [router]);

  if (!aufgabe) return null;
  return (
    <section className="tvaufgabe" data-tv-aufgabe role="dialog" aria-label={`Aufgabe am Fernseher: ${aufgabe.titel}`}>
      <p className="tvaufgabe__label">Aufgabe am Fernseher</p>
      <h2 className="tvaufgabe__titel" data-tv-aufgabe-titel>
        {aufgabe.titel}
      </h2>
      {aufgabe.meta ? <p className="tvaufgabe__meta">{aufgabe.meta}</p> : null}
    </section>
  );
}
