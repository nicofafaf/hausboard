"use client";

/**
 * TV-Seite Chronik (/tv/chronik): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die letzten Einträge der Hauschronik als
 * Karten mit Messingzeichen, Gericht, Person, Kiste und Zeitpunkt. Die
 * Einträge werden wie bisher alle 5 Sekunden nachgeladen. Pfeiltasten wechseln
 * mit Umlauf, OK/Enter öffnet die Kistenstaffel, Zurück führt zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-chronik-start.css";

export interface ChronikKarte {
  id: string;
  recipeName: string;
  personName: string;
  chestLabel: string;
  drawnAt: string;
}

const BG = "/art/keyart/start/chronik-detail.jpg";
const VISIBLE = 4;
const POLL_MS = 5000;
const ZIEL = "/tv/kisten";

function tagInBerlin(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function datumLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function zeitLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function TvChronikStart({
  titel,
  wocheAb,
  eintraege: start,
}: {
  titel: string;
  wocheAb: string;
  eintraege: ChronikKarte[];
}) {
  const s = sFuer(useSprache());
  const [eintraege, setEintraege] = useState(start);
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  const sichtbar = eintraege.slice(0, VISIBLE);
  const aktivIndex = sichtbar.length === 0 ? 0 : Math.min(aktiv, sichtbar.length - 1);

  // Letzte Einträge alle 5 Sekunden nachladen, wie die bisherige Chronik.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/chronik", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { entries?: ChronikKarte[] };
        if (alive && Array.isArray(data.entries)) setEintraege(data.entries);
      } catch {
        // Kein Netz: der letzte Stand bleibt stehen.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    aktivRef.current = aktivIndex;
  }, [aktivIndex]);

  // Fokus zuerst auf der ersten Karte.
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (sichtbar.length === 0) return;
      const n = ((index % sichtbar.length) + sichtbar.length) % sichtbar.length;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [sichtbar.length],
  );

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    }
  }

  const dieseWoche = eintraege.filter((entry) => tagInBerlin(entry.drawnAt) >= wocheAb).length;
  const status =
    eintraege.length === 0
      ? s("Noch kein mythischer Zug.")
      : dieseWoche === 0
        ? s("Diese Woche kein Eintrag.")
        : dieseWoche === 1
          ? s("Diese Woche 1 Eintrag.")
          : s("Diese Woche {n} Einträge.", { n: dieseWoche });
  const feld =
    eintraege.length === 0
      ? s("0 Einträge")
      : eintraege.length === 1
        ? s("1 Eintrag")
        : s("{n} Einträge", { n: eintraege.length });

  return (
    <TvKeyart
      page="chronik"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={sichtbar[aktivIndex]?.id ?? ""}
      ariaLabel={s("Chronik am TV")}
      stageLabel={s("Letzte Einträge")}
      onKeyDown={beiTaste}
    >
      {sichtbar.length === 0 ? (
        <div className="tvc__empty" data-tvc-empty>
          <svg
            className="tvc__crown"
            viewBox="0 0 64 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 38 4 14l14 12L32 8l14 18 14-12-2 24Z" />
            <path d="M8 42h48" />
          </svg>
          <p className="tvc__emptytext">{s("Noch kein mythischer Zug.")}</p>
          <p className="tvc__emptyhint">Ein Mythic-Schlüssel öffnet die Mythic-Kiste.</p>
        </div>
      ) : (
        <ul
          className="tvc__row"
          role="list"
          style={{ gridTemplateColumns: `repeat(${sichtbar.length}, minmax(0, 1fr))` }}
        >
          {sichtbar.map((entry, index) => {
            const istAktiv = index === aktivIndex;
            return (
              <li key={entry.id} className={istAktiv ? "tvc__item is-active" : "tvc__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={ZIEL}
                  className={istAktiv ? "tvc__card is-active" : "tvc__card"}
                  data-tvc-card={entry.id}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvc__top">
                    <svg
                      className="tvc__crown"
                      viewBox="0 0 64 48"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 38 4 14l14 12L32 8l14 18 14-12-2 24Z" />
                      <path d="M8 42h48" />
                    </svg>
                    <span className="tvc__chest">{entry.chestLabel}</span>
                  </span>
                  <span className="tvc__dish" data-tvc-dish>
                    {entry.recipeName}
                  </span>
                  <span className="tvc__who">Gezogen von {entry.personName}</span>
                  <span className="tvc__when">
                    <span className="tvc__date">{datumLabel(entry.drawnAt)}</span>
                    <span className="tvc__time">{zeitLabel(entry.drawnAt)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </TvKeyart>
  );
}
