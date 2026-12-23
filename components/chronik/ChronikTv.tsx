"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ChronikEntryView } from "@/lib/mythic/chronik";
import { MythicCrown } from "@/components/kisten/KistenTeile";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, Karte } from "@/components/ui/hb";

const POLL_MS = 3000;
const VISIBLE = 5;

function dateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Berlin",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/** Hauschronik groß am TV: führender Mythic-Treffer im warmen Licht, darunter die letzten Züge. */
export default function ChronikTv({ initial }: { initial: ChronikEntryView[] }) {
  const [entries, setEntries] = useState(initial);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/chronik", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { entries?: ChronikEntryView[] };
        if (alive && Array.isArray(data.entries)) setEntries(data.entries);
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

  const latest = entries[0] ?? null;
  const rest = entries.slice(1, VISIBLE);

  return (
    <main className="chrontv tvframe" aria-label="Hauschronik am TV">
      <TvFace topic="chronik" />
      <header className="chrontv__top tvframe__head">
        <span className="chrontv__brand"><Icon name="book" size={34} variant="filled" /> Hauschronik</span>
        <span className="chrontv__count">
          {entries.length === 0
            ? "Noch kein mythischer Zug"
            : `${entries.length} ${entries.length === 1 ? "Eintrag" : "Einträge"}`}
        </span>
        <TvClock />
        <Link className="chrontv__back" href="/tv/kisten">
          Zur Kistenstaffel
        </Link>
      </header>

      {latest ? (
        <Karte as="section" className="chrontv__hero" aria-label="Neuester mythischer Zug">
          <span className="chrontv__glow" aria-hidden />
          <MythicCrown size={96} />
          <p className="chrontv__kicker"><Icon name="crown" size={26} variant="filled" /> Mythic</p>
          <h1 className="chrontv__dish">{latest.recipeName}</h1>
          <p className="chrontv__who">Gezogen von {latest.personName}</p>
          <p className="chrontv__meta">
            {dateLabel(latest.drawnAt)} · {latest.chestLabel}
          </p>
        </Karte>
      ) : (
        <Karte as="section" className="chrontv__empty">
          <MythicCrown size={96} />
          <p className="chrontv__kicker"><Icon name="crown" size={26} variant="filled" /> Mythic</p>
          <p className="chrontv__emptytext">
            Noch kein mythisches Gericht. Ein Mythic-Schlüssel öffnet die Mythic-Kiste.
          </p>
        </Karte>
      )}

      {rest.length > 0 ? (
        <ol className="chrontv__list">
          {rest.map((entry) => (
            <li className="chrontv__row" key={entry.id}>
              <span className="chrontv__rowdish">{entry.recipeName}</span>
              <span className="chrontv__rowmeta">
                {entry.personName} · {dateLabel(entry.drawnAt)} · {entry.chestLabel}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </main>
  );
}
