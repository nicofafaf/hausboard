"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { STAGE_BY_ID, STAGES } from "@/lib/wochenpack/stages";
import type { CollectionView } from "@/lib/wochenpack/collection";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, Karte } from "@/components/ui/hb";
import "./collection.css";

const FILTERS = ["alle", ...STAGES.map((stage) => stage.id)] as const;

export default function TvCollection({ view }: { view: CollectionView }) {
  const router = useRouter();
  const index = Math.max(0, FILTERS.indexOf(view.stage));
  const next = FILTERS[(index + 1) % FILTERS.length];

  useEffect(() => {
    const go = (stage: string, page: number) => {
      const query = new URLSearchParams();
      if (stage !== "alle") query.set("stufe", stage);
      if (page > 1) query.set("seite", String(page));
      const suffix = query.toString();
      router.push(`/tv/essen/sammlung${suffix ? `?${suffix}` : ""}`);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowRight") {
        event.preventDefault();
        go(next, 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        const previous = FILTERS[(index - 1 + FILTERS.length) % FILTERS.length];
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
  }, [index, next, router, view.page, view.pages, view.stage]);

  return (
    <main className="samtv tvframe" aria-label="Sammlung am TV">
      <TvFace topic="essen" />
      <header className="samtv__head tvframe__head">
        <div className="samtv__brand">
          <span><Icon name="chest" size={32} variant="filled" /> Sammlung</span>
          <small>
            {view.seenRecipes} von {view.totalRecipes} gezogen
          </small>
        </div>
        <TvClock />
        <nav className="samtv__filters" aria-label="Stufe">
          {FILTERS.map((filter) => {
            const active = view.stage === filter;
            const label = filter === "alle" ? "Alle" : STAGE_BY_ID[filter].word;
            return (
              <span
                key={filter}
                className={`samtv__filter${active ? " is-active" : ""}`}
                style={
                  filter === "alle"
                    ? undefined
                    : ({ "--stage": STAGE_BY_ID[filter].color } as React.CSSProperties)
                }
              >
                <i aria-hidden />
                {label}
              </span>
            );
          })}
        </nav>
        <Link className="samtv__back" href="/tv/essen">
          Kisten ›
        </Link>
      </header>

      <div className="samtv__grid">
        {view.cards.map((card) => {
          const stage = STAGE_BY_ID[card.stage];
          return (
            <Karte
              as="article"
              key={card.recipeId}
              className={`samtv__card${card.seen ? " is-seen" : " is-unseen"}`}
              style={{ "--stage": stage.color } as React.CSSProperties}
            >
              <strong className="samtv__name">{card.name}</strong>
              <div className="samtv__meta">
                <span className="samtv__stage">{stage.word}</span>
                <span className="samtv__time">
                  {card.timeMinutes === null ? "Zeit offen" : `${card.timeMinutes} Min.`}
                </span>
              </div>
            </Karte>
          );
        })}
      </div>

      <footer className="samtv__foot">
        <span>OK: Filter · ↑↓ blättern</span>
        <span>
          Seite {view.page} / {view.pages} · {view.cards.length} Gerichte
        </span>
      </footer>
    </main>
  );
}
