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
import type { IconName } from "@/components/ui/hb/Icon";
import type { StageCard } from "@/lib/shell/stage";
import AreaSwipe from "./AreaSwipe";
import { StageBar, StageHead } from "./StageChrome";
import { useSprache } from "@/components/i18n/useSprache";
import { navLabel } from "@/lib/i18n/ui";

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

/** Formularelemente behalten ihre Tasten und Gesten für sich. */
function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest("input, textarea, select, button, a, label"));
}

export default function Stage({
  title,
  context,
  icon,
  cards,
  nav,
  activeHref = "/",
  initialIndex = 0,
  bodies,
  actions,
  notice,
}: {
  title: string;
  /** Kopfmitte: Code-Eingang bei den Spielen, Datum bei Heute. */
  context?: ReactNode;
  icon?: IconName;
  cards: StageCard[];
  nav: NavItem[];
  activeHref?: string;
  initialIndex?: number;
  /** Eigener Inhalt der Mitte, z. B. Einkaufsliste oder Bestätigung. */
  bodies?: Record<string, ReactNode>;
  /** Eigener Knopf der Mitte, z. B. „Erledigt“ oder „Liste öffnen“. */
  actions?: Record<string, ReactNode>;
  /** Ein kurzer Hinweis über der Bühne, etwa nach dem Zurücksetzen. */
  notice?: ReactNode;
}) {
  const router = useRouter();
  const sprache = useSprache();
  const [active, setActive] = useState(() => wrap(initialIndex, cards.length));
  const [pressed, setPressed] = useState<string | null>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);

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
    <AreaSwipe areas={nav.map(({ href, label }) => ({ href, label }))}>
    <section
      className={`stage${notice ? " stage--notice" : ""}`}
      aria-labelledby="stage-title"
    >
      <StageHead title={title} context={context} icon={icon} sprache={sprache} />

      {notice ? (
        <div className="stage__notice" role="status">
          {notice}
        </div>
      ) : null}

      <ul
        className="stage__track"
        aria-label={`${title} ${navLabel(sprache, "Bühne")}`}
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

      <StageBar nav={nav} activeHref={activeHref} />
    </section>
    </AreaSwipe>
  );
}
