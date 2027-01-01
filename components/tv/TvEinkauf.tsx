"use client";

/**
 * W5 P9: Einkaufsliste am TV. Große Liste (offen zuerst, erledigt mit Haken).
 * Aktualisiert sich ohne Neuladen: sofort per SSE (`/api/events`, Signal
 * „change“) und zusätzlich als Rückfall alle 1,5 s über `/api/tv/einkauf`.
 * Fernbedienung: Pfeile bewegen den Fokus, OK löst den Fokus-Knopf aus,
 * Escape/Zurück führt zu /tv/haus. Kein Scrollen, kein Neon, kein Blau.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { einkaufKopf, einkaufWeitere, type TvEinkaufEintrag, type TvEinkaufView } from "@/lib/tv/einkauf";
import "./tv-einkauf.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const POLL_MS = 1500;

function uhrZeit(ms: number | null): string {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}

function Haken() {
  return (
    <svg className="tveinkauf__haken" viewBox="0 0 32 32" width={32} height={32} aria-hidden="true" focusable="false">
      <path
        d="M6 17.5 13 24.5 26 8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Zeile({
  eintrag,
  index,
  onFokus,
}: {
  eintrag: TvEinkaufEintrag;
  index: number;
  onFokus: (el: HTMLButtonElement | null) => void;
}) {
  const s = sFuer(useSprache());
  return (
    <button
      type="button"
      className={eintrag.erledigt ? "tveinkauf__zeile is-erledigt" : "tveinkauf__zeile"}
      data-tv-einkauf-zeile={eintrag.id}
      data-tv-einkauf-erledigt={eintrag.erledigt ? "true" : "false"}
      data-tv-einkauf-index={index}
      tabIndex={-1}
      ref={(el) => {
        if (index === 0) onFokus(el);
      }}
    >
      <span className="tveinkauf__marke" aria-hidden="true">
        {eintrag.erledigt ? <Haken /> : eintrag.dringend ? <span className="tveinkauf__punkt" /> : null}
      </span>
      <span className="tveinkauf__name">{eintrag.name}</span>
      {eintrag.menge ? <span className="tveinkauf__menge">{eintrag.menge}</span> : null}
      {eintrag.erledigt ? <span className="tveinkauf__status">{s("erledigt")}</span> : null}
    </button>
  );
}

export default function TvEinkauf({ initial }: { initial: TvEinkaufView }) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const [view, setView] = useState<TvEinkaufView>(initial);
  const [stand, setStand] = useState<number | null>(null);
  const [fehler, setFehler] = useState(false);
  const stempelRef = useRef(initial.stempel);
  const ersteZeile = useRef<HTMLButtonElement | null>(null);
  const zurueckRef = useRef<HTMLAnchorElement | null>(null);

  const hole = useCallback(async () => {
    try {
      const res = await fetch("/api/tv/einkauf", { cache: "no-store" });
      if (!res.ok) {
        setFehler(true);
        return;
      }
      const data = (await res.json()) as TvEinkaufView;
      setFehler(false);
      setStand(Date.now());
      if (data && typeof data.stempel === "string" && data.stempel !== stempelRef.current) {
        stempelRef.current = data.stempel;
        setView(data);
      }
    } catch {
      setFehler(true);
    }
  }, []);

  // SSE: jede Änderung (z. B. Abhaken am Handy) holt den Stand sofort.
  useEffect(() => {
    hole();
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/events");
    } catch {
      source = null;
    }
    if (source) {
      source.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as { type?: string };
          if (payload.type === "change") void hole();
        } catch {
          // Heartbeat oder kaputte Zeile: nächster Takt holt den Stand.
        }
      };
    }
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void hole();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void hole();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      source?.close();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hole]);

  // Fokus startet sichtbar auf der ersten Zeile (oder auf „Zurück“).
  useEffect(() => {
    (ersteZeile.current ?? zurueckRef.current)?.focus({ preventScroll: true });
  }, []);

  // Fernbedienung: Pfeile bewegen den Fokus, Escape/Zurück geht nach /tv/haus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key;
      if (key === "Escape" || key === "Backspace" || key === "GoBack" || key === "BrowserBack" || key === "XF86Back") {
        event.preventDefault();
        event.stopPropagation();
        router.push("/tv/haus");
        return;
      }
      if (key === "ArrowDown" || key === "ArrowUp" || key === "ArrowRight" || key === "ArrowLeft") {
        const fokussierbar = Array.from(
          document.querySelectorAll<HTMLElement>("[data-tv-einkauf-zeile], [data-tv-einkauf-zurueck]"),
        );
        if (fokussierbar.length === 0) return;
        const aktuell = fokussierbar.indexOf(document.activeElement as HTMLElement);
        const schritt = key === "ArrowDown" || key === "ArrowRight" ? 1 : -1;
        const naechster = fokussierbar[(Math.min(0, aktuell) + schritt + fokussierbar.length) % fokussierbar.length];
        event.preventDefault();
        event.stopPropagation();
        naechster.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [router]);

  const leer = view.offen.length === 0 && view.erledigt.length === 0;
  let zeilenIndex = 0;

  return (
    <main
      className="tveinkauf"
      data-tv-einkauf
      data-tv-einkauf-stempel={view.stempel}
      data-tv-einkauf-offen-anzahl={view.offenAnzahl}
      data-tv-einkauf-fehler={fehler ? "true" : "false"}
      aria-label={s("Einkauf")}
    >
      <header className="tveinkauf__kopf">
        <h1 className="tveinkauf__titel">{s("Einkauf")}</h1>
        <p className="tveinkauf__stand" data-tv-einkauf-kopf>
          {s(einkaufKopf(view))}
          <span className="tveinkauf__uhr" data-tv-einkauf-stand>
            {stand ? ` · ${uhrZeit(stand)}` : ""}
          </span>
        </p>
      </header>

      <section className="tveinkauf__liste" aria-label={s("Einkaufsliste")}>
        {leer ? (
          <p className="tveinkauf__leer" data-tv-einkauf-leer>
            {s("Einkaufsliste ist leer.")}
          </p>
        ) : (
          <>
            {view.offen.map((eintrag) => (
              <Zeile
                key={eintrag.id}
                eintrag={eintrag}
                index={zeilenIndex++}
                onFokus={(el) => {
                  if (!ersteZeile.current) ersteZeile.current = el;
                }}
              />
            ))}
            {view.weitere > 0 ? (
              <p className="tveinkauf__mehr" data-tv-einkauf-weitere>
                {s(einkaufWeitere(view.weitere))}
              </p>
            ) : null}
            {view.erledigt.length > 0 ? (
              <ul className="tveinkauf__erledigt" aria-label={s("Erledigt")}>
                {view.erledigt.map((eintrag) => (
                  <li key={eintrag.id}>
                    <Zeile eintrag={eintrag} index={zeilenIndex++} onFokus={() => undefined} />
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </section>

      <footer className="tveinkauf__fuss">
        <a
          ref={zurueckRef}
          href="/tv/haus"
          className="tveinkauf__zurueck"
          data-tv-einkauf-zurueck
          onClick={(event) => {
            event.preventDefault();
            router.push("/tv/haus");
          }}
        >
          {s("Zurück")}
        </a>
      </footer>
    </main>
  );
}
