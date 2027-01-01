"use client";

/**
 * Sammlung am TV (/tv/essen/sammlung) im Keyart-Muster: vollflächiges Essen-
 * Keyart, Kopf mit Wortzeichen und Uhr, links Datum, großer Serifentitel,
 * Messingstrich, Status und ruhiges Feld. Unten die Filter (Alle und die fünf
 * Stufen) als fokussierbare Knöpfe, das Raster der acht Gerichte als Karten
 * mit Goldfokus und die Fußzeile mit „Kisten ›“ sowie Blättern.
 *
 * Die bisherigen Tastaturkürzel bleiben: Enter/Leertaste/→ nächster Filter,
 * ← voriger Filter, ↓/PageDown nächste Seite, ↑/PageUp vorige Seite. Alle
 * acht Karten sind per Tab erreichbar und zeigen den Goldfokus.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { STAGE_BY_ID, STAGES } from "@/lib/wochenpack/stages";
import type { CollectionView } from "@/lib/wochenpack/collection";
import TvKeyart, { useTvKeyartBack } from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-sammlung-keyart.css";

const FILTERS = ["alle", ...STAGES.map((stage) => stage.id)] as const;

export default function TvCollection({ view }: { view: CollectionView }) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const zurueck = useTvKeyartBack();
  const index = Math.max(0, FILTERS.indexOf(view.stage));
  const next = FILTERS[(index + 1) % FILTERS.length];
  const previous = FILTERS[(index - 1 + FILTERS.length) % FILTERS.length];
  const [aktiv, setAktiv] = useState(0);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const firstCardFocused = useRef(false);

  const go = useCallback(
    (stage: string, page: number) => {
      const query = new URLSearchParams();
      if (stage !== "alle") query.set("stufe", stage);
      if (page > 1) query.set("seite", String(page));
      const suffix = query.toString();
      router.push(`/tv/essen/sammlung${suffix ? `?${suffix}` : ""}`);
    },
    [router],
  );

  // Fokus zuerst auf der ersten Karte (wie bei den anderen Keyart-Seiten).
  useEffect(() => {
    if (firstCardFocused.current || view.cards.length === 0) return;
    firstCardFocused.current = true;
    cardRefs.current[0]?.focus({ preventScroll: true });
  }, [view.cards.length]);

  useEffect(() => {
    if (aktiv < view.cards.length) return;
    setAktiv(0);
  }, [aktiv, view.cards.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      // Nach einem Filter- oder Seitenwechsel kann der Fokus auf dem Körper
      // liegen (die alte Karte ist weg). Dann muss Zurück hier ankommen.
      const root = document.querySelector("[data-tvka-root]");
      if ((event.key === "Escape" || event.key === "Backspace") && (!root || !root.contains(target))) {
        event.preventDefault();
        zurueck();
        return;
      }
      const onButton = Boolean(target?.closest?.("button, a[href]"));
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowRight") {
        // Knöpfe und Links lösen mit Enter/Leertaste ihr eigenes Ziel aus.
        if (onButton && (event.key === "Enter" || event.key === " ")) return;
        event.preventDefault();
        go(next, 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(previous, 1);
      } else if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        if (view.page < view.pages) go(view.stage, view.page + 1);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        if (view.page > 1) go(view.stage, view.page - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, next, previous, view.page, view.pages, view.stage, zurueck]);

  const status = s("{seen} von {total} Gerichten gezogen.", { seen: view.seenRecipes, total: view.totalRecipes });
  const feld = s("Seite {p} / {t}", { p: view.page, t: view.pages });

  return (
    <TvKeyart
      page="sammlung"
      titel={s("Sammlung")}
      status={status}
      feld={feld}
      bg="/art/keyart/start/essen-sammlung-detail.jpg"
      aktiv={view.cards[aktiv]?.recipeId ?? view.stage}
      ariaLabel={s("Sammlung am TV")}
      stageLabel={s("Gerichte der Sammlung")}
      footer={
        <div className="tvsam__foot">
          <Link className="tvsam__back" href="/tv/essen">
            {s("Kisten")} ›
          </Link>
          <p className="tvsam__count" data-tvsam-count>
            {view.page} / {view.pages} · {view.cards.length}{" "}
            {s(view.cards.length === 1 ? "Gericht" : "Gerichte")}
          </p>
          <div className="tvsam__pager">
            <button
              type="button"
              className="tvka-btn tvsam__pagebtn"
              disabled={view.page <= 1}
              onClick={() => go(view.stage, view.page - 1)}
              aria-label={s("Vorige Seite")}
            >
              ‹ {s("Zurück")}
            </button>
            <button
              type="button"
              className="tvka-btn tvsam__pagebtn"
              disabled={view.page >= view.pages}
              onClick={() => go(view.stage, view.page + 1)}
              aria-label={s("Nächste Seite")}
            >
              {s("Weiter")} ›
            </button>
          </div>
        </div>
      }
    >
      <div className="tvsam">
        <nav className="tvsam__filters" aria-label={s("Stufe")}>
          {FILTERS.map((filter) => {
            const isActive = view.stage === filter;
            const label = filter === "alle" ? s("Alle") : s(STAGE_BY_ID[filter].word);
            return (
              <button
                key={filter}
                type="button"
                className={isActive ? "tvsam__filter is-active" : "tvsam__filter"}
                data-tvsam-filter={filter}
                data-active={isActive ? "true" : "false"}
                aria-pressed={isActive}
                onClick={() => go(filter, 1)}
              >
                <i aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        {view.cards.length === 0 ? (
          <p className="tvsam__leer" data-tvsam-leer>
            {s("Keine Gerichte in dieser Stufe.")}
          </p>
        ) : (
          <ul className="tvsam__grid" role="list">
            {view.cards.map((card, cardIndex) => {
              const stage = STAGE_BY_ID[card.stage];
              const isActive = cardIndex === aktiv;
              return (
                <li key={card.recipeId} className="tvsam__item">
                  <article
                    ref={(el) => {
                      cardRefs.current[cardIndex] = el;
                    }}
                    tabIndex={0}
                    className={[
                      "tvka-card",
                      "tvsam__card",
                      card.seen ? "is-seen" : "is-unseen",
                      isActive ? "is-active" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    data-tvsam-card={card.recipeId}
                    data-tvka-card={card.recipeId}
                    data-active={isActive ? "true" : "false"}
                    aria-label={`${card.name}, ${s(stage.word)}, ${
                      card.timeMinutes === null ? s("Zeit offen") : s("{n} Minuten", { n: card.timeMinutes })
                    }${card.seen ? s(", gesehen") : s(", ungesehen")}`}
                    onFocus={() => setAktiv(cardIndex)}
                    onClick={() => setAktiv(cardIndex)}
                  >
                    <span className="tvsam__name">{card.name}</span>
                    <span className="tvsam__meta">
                      <span className="tvsam__stage">{s(stage.word)}</span>
                      <span className="tvsam__time">
                        {card.timeMinutes === null ? s("Zeit offen") : s("{n} Min.", { n: card.timeMinutes })}
                      </span>
                    </span>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </TvKeyart>
  );
}
