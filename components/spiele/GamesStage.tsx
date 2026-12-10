"use client";

/**
 * Die Spiele-Bühne: fünf Karten in einer Reihe, die mittlere im warmen Licht.
 *
 * Bedienung: Wischen (Touch) oder Pfeiltasten rücken die nächste Karte in die
 * Mitte. Antippen holt eine Seitenkarte nach vorn; die mittlere Karte öffnet
 * ihren Weg. Tastatur: eine Karte ist per Tab erreichbar, Pfeiltasten blättern,
 * Enter öffnet. Alles bewegt sich in 280 ms ohne Überschwingen.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavItem } from "@/lib/shell/nav";
import type { StageCard } from "@/lib/shell/stage";
import JoinCodeForm from "./JoinCodeForm";

const OPEN_DELAY_MS = 140;

function wrap(index: number, count: number): number {
  return ((index % count) + count) % count;
}

function distance(index: number, active: number, count: number): number {
  let d = index - active;
  if (d > count / 2) d -= count;
  if (d < -count / 2) d += count;
  return d;
}

function clockText(): string {
  return new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

export default function GamesStage({
  cards,
  nav,
  activeHref = "/bereich/spiele",
}: {
  cards: StageCard[];
  nav: NavItem[];
  activeHref?: string;
}) {
  const router = useRouter();
  const firstRunning = cards.findIndex((card) => card.status !== null);
  const [active, setActive] = useState(firstRunning >= 0 ? firstRunning : 0);
  const [pressed, setPressed] = useState<string | null>(null);
  const [clock, setClock] = useState<string | null>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);

  useEffect(() => {
    setClock(clockText());
    const timer = window.setInterval(() => setClock(clockText()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (pressed === null) return;
    const timer = window.setTimeout(() => setPressed(null), OPEN_DELAY_MS + 260);
    return () => window.clearTimeout(timer);
  }, [pressed]);

  const move = (delta: number) => {
    const next = wrap(active + delta, cards.length);
    setActive(next);
    links.current[next]?.focus({ preventScroll: true });
  };

  const openCard = (event: React.MouseEvent<HTMLAnchorElement>, index: number) => {
    if (Date.now() < suppressClick.current) {
      event.preventDefault();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const card = cards[index];
    if (!card) return;
    event.preventDefault();
    const fromKeyboard = event.detail === 0;
    if (!fromKeyboard && index !== active) {
      setActive(index);
      links.current[index]?.focus({ preventScroll: true });
      return;
    }
    setPressed(card.id);
    window.setTimeout(() => router.push(card.href), OPEN_DELAY_MS);
  };

  return (
    <section className="stage" aria-labelledby="stage-title">
      <header className="stage__head">
        <p className="stage__brand" id="stage-title">
          <span className="stage__mark" aria-hidden />
          HausBoard <span aria-hidden>·</span> Spiele
        </p>
        <div className="stage__join">
          <JoinCodeForm />
        </div>
        <p className="stage__clock" aria-label="Uhrzeit">
          {clock ?? "--:--"}
        </p>
      </header>

      <ul
        className="stage__track"
        aria-label="Spiele auf der Bühne"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            move(1);
          } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            move(-1);
          } else if (event.key === "Home") {
            event.preventDefault();
            move(-active);
          } else if (event.key === "End") {
            event.preventDefault();
            move(cards.length - 1 - active);
          }
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") return;
          drag.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = drag.current;
          drag.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) > 10) suppressClick.current = Date.now() + 400;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {cards.map((card, index) => {
          const d = distance(index, active, cards.length);
          const isActive = d === 0;
          return (
            <li key={card.id} className={`stage__slot is-d${d}`} data-active={isActive}>
              <Link
                ref={(element) => {
                  links.current[index] = element;
                }}
                className={`stage__card${pressed === card.id ? " is-pressed" : ""}`}
                href={card.href}
                aria-label={`${card.title} – ${card.cta}`}
                aria-current={isActive ? "true" : undefined}
                tabIndex={isActive ? 0 : -1}
                onClick={(event) => openCard(event, index)}
                onFocus={() => setActive(index)}
              >
                {/* Bild aus dem Repo, kein neues Paket. */}
                <img
                  className="stage__image"
                  src={card.image.src}
                  srcSet={card.image.srcSet}
                  sizes="(max-width: 899px) 90vw, 40vw"
                  alt=""
                  width={640}
                  height={400}
                  decoding="async"
                  loading={isActive ? "eager" : "lazy"}
                />
                <span className="stage__scrim" aria-hidden />
                <span className="stage__glow" aria-hidden />
                <span className="stage__flash" aria-hidden />
                <span className="stage__body">
                  {card.status ? (
                    <span className="stage__status">
                      <span className="stage__dot" aria-hidden />
                      {card.status}
                    </span>
                  ) : null}
                  <span className="stage__copy">
                    <strong className="stage__title">{card.title}</strong>
                    <span className="stage__tagline">{card.tagline}</span>
                    <span className="stage__meta">{card.meta}</span>
                  </span>
                  <span className="stage__cta">{card.cta}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <nav className="stage__bar" aria-label="Bereiche">
        {nav.map((item) => {
          const isCurrent = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={isCurrent ? "stage__navitem is-active" : "stage__navitem"}
              aria-current={isCurrent ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
