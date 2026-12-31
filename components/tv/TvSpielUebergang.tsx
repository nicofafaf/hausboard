"use client";

/**
 * Ruhiger Übergang zwischen TV-Seiten und Spielen: erst ein dunkler
 * Zwischenschritt mit Messingstrich und Spielnamen, dann die nächste Seite.
 * Der Übergang legt sich vor der Navigation über das Bild, damit die Seite
 * nicht hart springt. Bei prefers-reduced-motion gibt es keine Bewegung, nur
 * ein Ausblenden. Dauer 360–420 ms.
 */
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Siegel from "@/components/game/juice/Siegel";
import { FIGUR_NACH_ID, figurFuerPfad, type FigurId } from "@/lib/game/figuren";
import "./tv-spieluebergang.css";

type Phase = "idle" | "show" | "out";

export function spielName(pathname: string): string {
  const regeln: Array<[RegExp, string]> = [
    [/^\/tv\/schwarzmarkt(?:\/|$)/, "Schwarzmarkt"],
    [/^\/tv\/kopfgeld(?:\/|$)/, "Kopfgeld"],
    [/^\/tv\/nullstunde(?:\/|$)/, "Nullstunde"],
    [/^\/tv\/activity(?:\/|$)/, "Activity"],
    [/^\/tv\/familieparty(?:\/|$)/, "FamilieParty"],
    [/^\/tv\/spiele(?:\/|$)/, "Spiele"],
    [/^\/tv\/lobby(?:\/|$)/, "Lobby"],
    [/^\/tv\/kisten(?:\/|$)/, "Kistenstaffel"],
    [/^\/tv\/rueckblick(?:\/|$)/, "Rückblick"],
    [/^\/tv\/pack(?:\/|$)/, "Wochenpack"],
    [/^\/tv\/buehne(?:\/|$)/, "Bühne"],
    [/^\/tv\/zug(?:\/|$)/, "Zug"],
    [/^\/tv\/muell(?:\/|$)/, "Müll"],
    [/^\/tv\/essen(?:\/|$)/, "Essen"],
    [/^\/tv\/haus(?:\/|$)/, "Haus"],
    [/^\/tv\/budget(?:\/|$)/, "Budget"],
    [/^\/tv\/uebersicht(?:\/|$)/, "Übersicht"],
    [/^\/tv\/sonntag(?:\/|$)/, "Sonntag"],
    [/^\/tv\/erinnerung(?:\/|$)/, "Erinnerung"],
    [/^\/tv\/chronik(?:\/|$)/, "Chronik"],
    [/^\/tv\/koppeln(?:\/|$)/, "Koppeln"],
    [/^\/tv\/?$/, "Start"],
  ];
  for (const [muster, name] of regeln) {
    if (muster.test(pathname)) return name;
  }
  return "HausBoard";
}

function istTvPfad(pathname: string): boolean {
  return pathname === "/tv" || pathname.startsWith("/tv/");
}

export default function TvSpielUebergang() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [phase, setPhase] = useState<Phase>("idle");
  const [name, setName] = useState("");
  const [figur, setFigur] = useState<FigurId | null>(null);
  const pendingRef = useRef<{ pathname: string; href: string } | null>(null);
  const pathRef = useRef(pathname);
  const phaseRef = useRef<Phase>("idle");
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    pathRef.current = pathname;
    const pending = pendingRef.current;
    if (!pending) return;
    if (pending.pathname !== pathname) return;
    pendingRef.current = null;
    const out = window.setTimeout(() => {
      setPhase("out");
      const idle = window.setTimeout(() => setPhase("idle"), 200);
      timersRef.current.push(idle);
    }, 0);
    timersRef.current.push(out);
  }, [pathname]);

  // Programmgesteuerte Wechsel (z. B. Fernbedienung) ebenfalls weich abdecken.
  useEffect(() => {
    const vorher = pathRef.current;
    if (vorher === pathname || !istTvPfad(vorher) || !istTvPfad(pathname)) return;
    if (pendingRef.current) return;
    setName(spielName(pathname));
    setFigur(figurFuerPfad(pathname)?.id ?? null);
    setPhase("show");
    const out = window.setTimeout(() => {
      setPhase("out");
      const idle = window.setTimeout(() => setPhase("idle"), 200);
      timersRef.current.push(idle);
    }, 160);
    timersRef.current.push(out);
  }, [pathname]);

  useEffect(() => {
    const clearTimers = () => {
      for (const t of timersRef.current) window.clearTimeout(t);
      timersRef.current = [];
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      let ziel: URL;
      try {
        ziel = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (ziel.origin !== window.location.origin) return;
      if (!istTvPfad(ziel.pathname)) return;
      if (ziel.pathname === pathRef.current) return;

      event.preventDefault();
      event.stopPropagation();
      clearTimers();
      pendingRef.current = { pathname: ziel.pathname, href: `${ziel.pathname}${ziel.search}${ziel.hash}` };
      setName(spielName(ziel.pathname));
      setFigur(figurFuerPfad(ziel.pathname)?.id ?? null);
      setPhase("show");
      const reduziert =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Erst nach dem ersten Bild des Zwischenschritts weitergehen, damit er
      // wirklich sichtbar ist (auch wenn React etwas Zeit zum Zeichnen braucht).
      const starteNavigation = () => {
        if (!pendingRef.current) return;
        const navigate = window.setTimeout(
          () => {
            if (pendingRef.current) router.push(pendingRef.current.href);
          },
          reduziert ? 90 : 140,
        );
        // Sicherheitsnetz, falls die Navigation ausbleibt.
        const safety = window.setTimeout(() => {
          if (phaseRef.current === "show") {
            pendingRef.current = null;
            setPhase("out");
            const idle = window.setTimeout(() => setPhase("idle"), 200);
            timersRef.current.push(idle);
          }
        }, 1000);
        timersRef.current.push(navigate, safety);
      };
      requestAnimationFrame(() => requestAnimationFrame(starteNavigation));
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
      pendingRef.current = null;
    };
  }, [router]);

  const aktiv = phase !== "idle";
  const figurDef = figur ? FIGUR_NACH_ID[figur] : null;
  return (
    <div
      className={`tvue${aktiv ? " is-active" : ""}`}
      data-tv-uebergang={phase}
      data-tv-uebergang-name={name}
      aria-hidden={aktiv ? undefined : true}
      role="status"
      aria-live="polite"
    >
      <div className="tvue__inner">
        <span className="tvue__linie" aria-hidden="true" />
        {figurDef ? (
          <span className="tvue__siegel" data-tv-uebergang-figur={figurDef.id} aria-hidden="true">
            <Siegel art={figurDef.siegel} groesse={48} />
          </span>
        ) : null}
        <p className="tvue__kicker">HausBoard · TV</p>
        <p className="tvue__name" data-tv-uebergang-titel>
          {name}
        </p>
        {figurDef ? (
          <p className="tvue__figur" data-tv-uebergang-figurname>
            {figurDef.name}
          </p>
        ) : null}
        <span className="tvue__linie" aria-hidden="true" />
      </div>
    </div>
  );
}
