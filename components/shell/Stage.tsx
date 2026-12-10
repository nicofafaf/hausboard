"use client";

/**
 * Die Bühne: fünf Karten in einer Reihe, die mittlere im warmen Licht.
 *
 * Dieselbe Bühne für Spiele, Heute, Müll und Einkauf. Wischen oder Pfeiltasten
 * rücken die nächste Karte in die Mitte. Antippen holt eine Seitenkarte nach
 * vorn; die mittlere öffnet ihren Weg. Karten mit eigenem Inhalt (Formular,
 * Knopf) sind keine Links: sie rücken nur nach vorn, die Bedienelemente
 * arbeiten direkt. Tastatur: eine Karte ist per Tab erreichbar, Pfeiltasten
 * blättern, Enter öffnet. Bewegung: 280 ms, kein Überschwingen.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import type { StageCard } from "@/lib/shell/stage";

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

/** Formularelemente behalten ihre Tasten und Gesten für sich. */
function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("input, textarea, select, button, a, label"));
}

const ICONS: Record<string, ReactNode> = {
  "/": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 3.6 4.6 9.4V20h4.6v-5.6h5.6V20h4.6V9.4L12 3.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  ),
  "/haus": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M12 3 3.5 7.6 12 12.2l8.5-4.6L12 3Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3.5 12.4 12 17l8.5-4.6M3.5 16.9 12 21.5l8.5-4.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" opacity="0.75" />
    </svg>
  ),
  "/woche": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3.8" y="5.2" width="16.4" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3.4v3.4M16 3.4v3.4M4 10h16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/verlauf": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7.6V12l3.1 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/bereich/spiele": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="4" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16.5" cy="16.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  ),
  "/einkauf": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4.5 8h15l-1.2 11.2a2 2 0 0 1-2 1.8H7.7a2 2 0 0 1-2-1.8L4.5 8Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8V6.4a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/muell": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 7h14l-1 12.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8L5 7Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M4 7h16M9.5 4h5M10 11v6M14 11v6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/verwaltung": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
};

/** Bühnen-Ziele mit eigenem Pfad nutzen das Symbol ihres Bereichs. */
const ICON_ALIAS: Record<string, string> = {
  "/bereich/muell": "/muell",
  "/bereich/einkauf": "/einkauf",
  "/bereich/haushalt": "/woche",
  "/bereich/verwaltung": "/verwaltung",
};

export default function Stage({
  title,
  context,
  cards,
  nav,
  activeHref = "/",
  initialIndex = 0,
  bodies,
  actions,
}: {
  title: string;
  /** Kopfmitte: Code-Eingang bei den Spielen, Datum bei Heute. */
  context?: ReactNode;
  cards: StageCard[];
  nav: NavItem[];
  activeHref?: string;
  initialIndex?: number;
  /** Eigener Inhalt der Mitte, z. B. Einkaufsliste oder Bestätigung. */
  bodies?: Record<string, ReactNode>;
  /** Eigener Knopf der Mitte, z. B. „Erledigt“ oder „Liste öffnen“. */
  actions?: Record<string, ReactNode>;
}) {
  const router = useRouter();
  const [active, setActive] = useState(() => wrap(initialIndex, cards.length));
  const [pressed, setPressed] = useState<string | null>(null);
  const [clock, setClock] = useState<string | null>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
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

  const focusCard = (index: number) => {
    (links.current[index] ?? cardRefs.current[index])?.focus({ preventScroll: true });
  };

  const move = (delta: number) => {
    const next = wrap(active + delta, cards.length);
    setActive(next);
    focusCard(next);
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
      focusCard(index);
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
          HausBoard <span aria-hidden>·</span> {title}
        </p>
        <div className="stage__context">{context}</div>
        <p className="stage__clock" aria-label="Uhrzeit">
          {clock ?? "--:--"}
        </p>
      </header>

      <ul
        className="stage__track"
        aria-label={`${title} auf der Bühne`}
        onKeyDown={(event) => {
          if (isControl(event.target)) return;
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
          if (isControl(event.target)) return;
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
          const body = bodies?.[card.id];
          const action = actions?.[card.id];
          const interactive = Boolean(body || action);
          const className = `stage__card${pressed === card.id ? " is-pressed" : ""}${
            card.tone ? ` stage__card--${card.tone}` : ""
          }`;
          const inner = (
            <>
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
              <div className="stage__body">
                {card.status ? (
                  <span className="stage__status">
                    <span className="stage__dot" aria-hidden />
                    <span className="stage__status--full">{card.status}</span>
                    <span className="stage__status--short" aria-hidden>
                      {card.shortStatus ?? card.status}
                    </span>
                  </span>
                ) : null}
                <div className="stage__copy">
                  {card.person ? (
                    <span className="stage__person">
                      <AvatarPortrait
                        seed={card.person.seed}
                        className="stage__person-face"
                      />
                      <span className="stage__person-name">{card.person.name}</span>
                    </span>
                  ) : null}
                  <strong className="stage__title">
                    <span className="stage__title--full">{card.title}</span>
                    <span className="stage__title--short" aria-hidden>
                      {card.shortTitle ?? card.title}
                    </span>
                  </strong>
                  <span className="stage__tagline">{card.tagline}</span>
                  {body ? (
                    <div className="stage__custom">{body}</div>
                  ) : (
                    <span className="stage__meta">{card.meta}</span>
                  )}
                </div>
                {action ? (
                  <div className="stage__action">{action}</div>
                ) : (
                  <span className="stage__cta">{card.cta}</span>
                )}
              </div>
            </>
          );
          return (
            <li key={card.id} className={`stage__slot is-d${d}`} data-card={card.id} data-active={isActive}>
              {interactive ? (
                <div
                  ref={(element) => {
                    cardRefs.current[index] = element;
                  }}
                  className={className}
                  role="group"
                  aria-label={card.title}
                  tabIndex={isActive ? 0 : -1}
                  onClick={(event) => {
                    if (isControl(event.target)) return;
                    if (index !== active) {
                      setActive(index);
                      focusCard(index);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    if (isControl(event.target)) return;
                    event.preventDefault();
                    if (index !== active) {
                      setActive(index);
                      focusCard(index);
                    }
                  }}
                  onFocus={() => setActive(index)}
                >
                  {inner}
                </div>
              ) : (
                <Link
                  ref={(element) => {
                    links.current[index] = element;
                  }}
                  className={className}
                  href={card.href}
                  aria-label={`${card.title} – ${card.cta}`}
                  aria-current={isActive ? "true" : undefined}
                  tabIndex={isActive ? 0 : -1}
                  onClick={(event) => openCard(event, index)}
                  onFocus={() => setActive(index)}
                >
                  {inner}
                </Link>
              )}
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
              aria-label={item.label}
              title={item.label}
            >
              <span className="stage__navicon" aria-hidden>
                {ICONS[ICON_ALIAS[item.href] ?? item.href]}
              </span>
              <span className="stage__navlabel">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
