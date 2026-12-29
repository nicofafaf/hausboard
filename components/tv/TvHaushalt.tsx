"use client";

/**
 * Übersicht für alle am Fernseher (/tv): sechs ruhige Ansichten im Wechsel.
 * Ohne Eingabe geht es alle 90 Sekunden weiter (Heute → Woche/Alltag → Müll →
 * Küche/Essen → Spiele → Karten). Jede Pfeiltaste, OK, ein Tipp oder ein Wisch
 * vom Handy setzt den 90-Sekunden-Timer zurück. Bei reduzierter Bewegung
 * wechselt nichts von selbst: „Wechsel nur per Taste“.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { isStartCard, START_CARDS, type StartCardId } from "@/lib/tv/startCards";
import { startArt } from "@/lib/tv/startArt";
import type {
  TvOverviewBoard,
  TvOverviewColumn,
  TvOverviewData,
  TvOverviewWaste,
} from "@/lib/tv/overview";
import "./tv-haushalt.css";

export const TV_OVERVIEW_AUTO_MS = 90_000;

const VIEWS = [
  { id: "heute", label: "Heute", title: "Heute" },
  { id: "woche", label: "Woche", title: "Woche & Alltag" },
  { id: "muell", label: "Müll", title: "Müll" },
  { id: "kueche", label: "Küche", title: "Küche & Essen" },
  { id: "spiele", label: "Spiele", title: "Spiele" },
  { id: "karten", label: "Karten", title: "Karten" },
] as const;

/** Wischen am Handy: Startkarten-Fokus → passende Ansicht am TV. */
const CARD_VIEW: Record<StartCardId, number> = {
  heute: 0,
  alltag: 1,
  kueche: 3,
  spiele: 4,
  haus: 5,
};

const REPORT_MS = 1000;
const REMOTE_POLL_MS = 400;

function clockNow(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function countLabel(count: number): string {
  return count === 1 ? "1 offen" : `${count} offen`;
}

function moreLabel(count: number): string {
  return count === 1 ? "und 1 weitere" : `und ${count} weitere`;
}

function BoardView({
  board,
  onInput,
}: {
  board: TvOverviewBoard;
  onInput: () => void;
}) {
  const columns: TvOverviewColumn[] = [
    ...board.people,
    ...(board.pool ? [board.pool] : []),
  ];

  if (columns.length === 0) {
    return <p className="tvh__empty">Nichts steht an.</p>;
  }

  return (
    <div className="tvh__boardwrap">
      <div
        className="tvh__board"
        style={{ ["--tvh-cols" as string]: String(columns.length) }}
      >
        {columns.map((column) => (
          <article
            key={column.id}
            className="tvh__person"
            data-tvh-person={column.id}
            data-tvh-name={column.name}
            data-pool={column.id === "shared" ? "true" : undefined}
            onPointerDown={onInput}
          >
            <header className="tvh__personhead">
              <h2 className="tvh__personname">{column.name}</h2>
              <p
                className={
                  column.overdueCount > 0
                    ? "tvh__personmeta is-overdue"
                    : "tvh__personmeta"
                }
              >
                {column.paused
                  ? "Abwesend"
                  : column.openCount === 0
                    ? "Nichts offen."
                    : column.overdueCount > 0
                      ? `${countLabel(column.openCount)} · ${column.overdueCount} überfällig`
                      : countLabel(column.openCount)}
              </p>
            </header>

            {column.tasks.length > 0 ? (
              <ul className="tvh__tasks">
                {column.tasks.map((task) => (
                  <li
                    key={task.id}
                    className={task.overdue ? "tvh__task is-overdue" : "tvh__task"}
                    data-tvh-task={task.id}
                    data-overdue={task.overdue ? "true" : undefined}
                    aria-label={task.overdue ? `${task.title}, überfällig` : task.title}
                  >
                    {task.overdue ? (
                      <span className="tvh__flag" aria-hidden="true">
                        !
                      </span>
                    ) : null}
                    <span className="tvh__tasktitle" title={task.title}>
                      {task.title}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            {column.more > 0 ? (
              <p className="tvh__more" data-tvh-more>
                {moreLabel(column.more)}
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function WasteView({ waste }: { waste: TvOverviewWaste }) {
  if (!waste.nextDate || waste.nextPickups.length === 0) {
    return <p className="tvh__empty">Nichts steht an.</p>;
  }
  return (
    <div className="tvh__waste" data-tvh-waste-next={waste.nextDate}>
      <article className="tvh__panel tvh__next">
        <p className="tvh__eyebrow">Nächste Abholung</p>
        <p className="tvh__nextwhen">{waste.nextWhen}</p>
        <p className="tvh__nextdate">{waste.nextDateLabel}</p>
        <ul className="tvh__nextlist">
          {waste.nextPickups.map((pickup) => (
            <li key={pickup.key} className="tvh__nextitem">
              <span className="tvh__nextkind">{pickup.label}</span>
              <span className="tvh__nextowner">{pickup.ownerLabel}</span>
            </li>
          ))}
        </ul>
      </article>
      <article className="tvh__panel tvh__upcoming">
        <p className="tvh__eyebrow">Demnächst</p>
        {waste.upcoming.length > 0 ? (
          <ul className="tvh__uplist">
            {waste.upcoming.map((pickup) => (
              <li key={pickup.key} className="tvh__upitem">
                <span className="tvh__upwhen">{pickup.whenShort}</span>
                <span className="tvh__upkind">{pickup.short}</span>
                <span className="tvh__upowner">
                  {pickup.ownerState === "done"
                    ? `${pickup.ownerName ?? "Erledigt"} · rausgestellt`
                    : (pickup.ownerName ?? "offen")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tvh__calm">Weitere Termine stehen nicht an.</p>
        )}
      </article>
    </div>
  );
}

function FoodView({ data }: { data: TvOverviewData }) {
  const { food } = data;
  return (
    <div className="tvh__food">
      <article className="tvh__panel">
        <h2 className="tvh__paneltitle">
          Essensplan{food.packAvailable && food.weekLabel ? ` · ${food.weekLabel}` : ""}
        </h2>
        {food.meals.length > 0 ? (
          <ul className="tvh__meallist">
            {food.meals.map((meal) => (
              <li
                key={meal.key}
                className={meal.hidden ? "tvh__meal is-hidden" : "tvh__meal"}
              >
                <span className="tvh__mealday">{meal.day}</span>
                <span className="tvh__mealname" title={meal.name}>
                  {meal.name}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tvh__calm">Nichts steht an.</p>
        )}
      </article>

      <article className="tvh__panel">
        <h2 className="tvh__paneltitle">Einkauf</h2>
        {!food.shoppingAvailable ? (
          <p className="tvh__calm">Nichts steht an.</p>
        ) : food.shoppingItems.length === 0 ? (
          <p className="tvh__calm">
            {food.shoppingTotalCount === 0 ? "Einkaufsliste ist leer." : "Alles erledigt."}
          </p>
        ) : (
          <>
            <p className="tvh__panelmeta">{food.shoppingProgress}</p>
            <ul className="tvh__shoplist">
              {food.shoppingItems.map((item) => (
                <li key={item.id} className="tvh__shopitem">
                  <span className="tvh__shopname" title={item.name}>
                    {item.name}
                  </span>
                  {item.quantity ? (
                    <span className="tvh__shopqty">{item.quantity}</span>
                  ) : null}
                </li>
              ))}
            </ul>
            {food.shoppingMore > 0 ? (
              <p className="tvh__more" data-tvh-more>
                {moreLabel(food.shoppingMore)}
              </p>
            ) : null}
          </>
        )}
      </article>
    </div>
  );
}

function GamesView({ data }: { data: TvOverviewData }) {
  if (data.games.length === 0) {
    return <p className="tvh__empty">Nichts steht an.</p>;
  }
  return (
    <div className="tvh__games">
      {data.games.map((game) => (
        <Link
          key={game.slug}
          href={game.href}
          className="tvh__game"
          data-tvh-game={game.slug}
        >
          <span className="tvh__gameart">
            <img src={game.art} alt="" loading="eager" decoding="async" />
          </span>
          <span className="tvh__gametitle">{game.titel}</span>
          <span className="tvh__gametext">{game.text}</span>
        </Link>
      ))}
    </div>
  );
}

export default function TvHaushalt({ data }: { data: TvOverviewData }) {
  const [view, setView] = useState(0);
  const [tick, setTick] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [uhr, setUhr] = useState("--:--");
  const [activeCard, setActiveCard] = useState(0);

  const viewRef = useRef(0);
  const activeCardRef = useRef(0);
  const lastFocusRef = useRef<string | null>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const hintRef = useRef<HTMLAnchorElement | null>(null);
  const uebersichtRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  useEffect(() => {
    activeCardRef.current = activeCard;
  }, [activeCard]);

  /** Jede Eingabe setzt den 90-Sekunden-Timer zurück. */
  const touch = useCallback(() => {
    setTick((value) => value + 1);
  }, []);

  const goTo = useCallback((index: number) => {
    const count = VIEWS.length;
    const next = ((index % count) + count) % count;
    setView(next);
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    const tickClock = () => setUhr(clockNow());
    tickClock();
    const id = window.setInterval(tickClock, 10_000);
    return () => window.clearInterval(id);
  }, []);

  // Rückweg von /tv/uebersicht (Esc/Backspace): Der Fokus landet wieder auf
  // dem Einstieg „Übersicht öffnen“ – gemerkt von TvKeyart als "tv:fokus".
  useEffect(() => {
    let ziel: string | null = null;
    try {
      ziel = sessionStorage.getItem("tv:fokus");
      if (ziel) sessionStorage.removeItem("tv:fokus");
    } catch {
      ziel = null;
    }
    if (ziel === "uebersicht") {
      uebersichtRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // Reduzierte Bewegung: kein automatischer Wechsel, nur per Taste.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);

  // Automatischer Wechsel alle 90 Sekunden, ohne Eingabe.
  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => {
      setView((current) => (current + 1) % VIEWS.length);
    }, TV_OVERVIEW_AUTO_MS);
    return () => window.clearTimeout(id);
  }, [view, tick, reduced]);

  // Tastatur: Pfeile wechseln die Ansicht, OK blättert weiter, jede Taste
  // setzt den Timer zurück. Auf „Karten“ wählen hoch/runter die Karte.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = event.key;
      const isArrow =
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "ArrowUp" ||
        key === "ArrowDown";
      const isActivate =
        key === "Enter" || key === " " || key === "Spacebar" || key === "OK" || key === "Select";
      if (!isArrow && !isActivate) return;

      touch();

      const interactive = target?.closest("a, button, [role='button']") ?? null;
      if (isActivate && interactive) return; // nativer Klick auf Link/Knopf

      // Aktionen im Kopf- und Titelbereich (Hinweis auf überfällige Aufgaben,
      // „Übersicht öffnen“): Liegt der Fokus auf einer Aktion, wechselt Pfeil
      // hoch/runter mit Umlauf zur nächsten; Enter öffnet nativ. Ohne Fokus
      // holt hoch/runter (außer auf „Karten“) die Aktionen in den Fokus.
      const aktionen = [hintRef.current, uebersichtRef.current].filter(
        (el): el is HTMLAnchorElement => el !== null,
      );
      const fokusAktion =
        target?.closest<HTMLAnchorElement>("[data-tvh-overdue], [data-tvh-uebersicht]") ?? null;
      if (fokusAktion && aktionen.includes(fokusAktion) && (key === "ArrowUp" || key === "ArrowDown")) {
        event.preventDefault();
        const dir = key === "ArrowDown" ? 1 : -1;
        const index = aktionen.indexOf(fokusAktion);
        const next = (index + dir + aktionen.length) % aktionen.length;
        aktionen[next]?.focus({ preventScroll: true });
        return;
      }

      if (key === "ArrowLeft") {
        event.preventDefault();
        goTo(viewRef.current - 1);
        return;
      }
      if (key === "ArrowRight") {
        event.preventDefault();
        goTo(viewRef.current + 1);
        return;
      }
      if (key === "ArrowUp" || key === "ArrowDown") {
        const current = viewRef.current;
        const dir = key === "ArrowDown" ? 1 : -1;
        if (current === 5) {
          event.preventDefault();
          const count = START_CARDS.length;
          const next = ((activeCardRef.current + dir) % count + count) % count;
          setActiveCard(next);
          activeCardRef.current = next;
          cardRefs.current[next]?.focus({ preventScroll: true });
        } else if (!interactive && aktionen.length > 0) {
          event.preventDefault();
          (dir === 1 ? aktionen[0] : aktionen[aktionen.length - 1])?.focus({ preventScroll: true });
        }
        return;
      }
      if (isActivate) {
        event.preventDefault();
        goTo(viewRef.current + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, touch]);

  // Tippen, Wischen oder eine Fernbedienungs-Eingabe setzen den Timer zurück.
  useEffect(() => {
    const onActivity = () => touch();
    window.addEventListener("tv-activity", onActivity);
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("touchstart", onActivity, { passive: true });
    return () => {
      window.removeEventListener("tv-activity", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("touchstart", onActivity);
    };
  }, [touch]);

  // Der TV meldet sich bei der Fernbedienung als Startfläche.
  useEffect(() => {
    const send = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            report: {
              stage: "start",
              title: "Start",
              hint: "",
              volume: 6,
              paused: false,
              screenOn: true,
            },
          }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: nächster Herzschlag.
      }
    };
    void send();
    const id = window.setInterval(() => void send(), REPORT_MS);
    return () => window.clearInterval(id);
  }, []);

  // Wisch vom Handy: Der Fernbedienungs-Fokus wandert und wechselt die Ansicht.
  useEffect(() => {
    let alive = true;
    let inflight = false;
    const applyRemote = (remote: {
      mode?: string;
      focus?: string;
      nav?: string | null;
    }) => {
      if (remote.mode !== "start" || typeof remote.focus !== "string") return;
      if (lastFocusRef.current === null) {
        lastFocusRef.current = remote.focus;
        return;
      }
      if (lastFocusRef.current === remote.focus) return;
      lastFocusRef.current = remote.focus;
      touch();
      if (remote.nav && (remote.nav.startsWith("open:") || remote.nav.startsWith("goto:"))) {
        return; // TvRemoteBridge öffnet die Seite; Timer ist zurückgesetzt.
      }
      if (!isStartCard(remote.focus)) return;
      const target = CARD_VIEW[remote.focus];
      if (viewRef.current !== target) {
        setView(target);
        setTick((value) => value + 1);
      }
      if (remote.focus === "haus") {
        const index = START_CARDS.findIndex((card) => card.slug === "haus");
        if (index >= 0) {
          setActiveCard(index);
          activeCardRef.current = index;
        }
      }
    };
    const poll = async () => {
      if (document.visibilityState !== "visible" || inflight) return;
      inflight = true;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const payload = (await res.json()) as {
          remote?: { mode?: string; focus?: string; nav?: string | null };
        };
        if (alive && payload.remote) applyRemote(payload.remote);
      } catch {
        // Kein Netz: nächster Versuch.
      } finally {
        inflight = false;
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), REMOTE_POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [touch]);

  const current = VIEWS[view] ?? VIEWS[0];
  const activeCardSlug = START_CARDS[activeCard]?.slug ?? "heute";

  return (
    <main
      className="tvh"
      data-tvh-root
      data-tvs-root
      data-tvh-view={current.id}
      data-tvh-view-index={view}
      aria-label="Haushalts-Übersicht"
    >
      <header className="tvh__head">
        <p className="tvh__brand">
          <span className="tvh__mark" aria-hidden="true" />
          <span>HAUSBOARD</span>
        </p>
        {data.offenHinweis ? (
          <Link
            ref={hintRef}
            href={data.offenHinweis.href}
            className="tvh__overdue"
            data-tvh-overdue={data.offenHinweis.anzahl}
            onFocus={touch}
            onClick={touch}
          >
            <span className="tvh__overduezahl">{data.offenHinweis.text}</span>
            <span className="tvh__overduepunkt" aria-hidden="true">
              {" · "}
            </span>
            <span className="tvh__overdueaktion">{data.offenHinweis.aktion}</span>
          </Link>
        ) : null}
        <div className="tvh__headmeta">
          <p className="tvh__date">{data.dateLabel}</p>
          <time className="tvh__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
            {uhr}
          </time>
        </div>
      </header>

      <section className="tvh__hero">
        <div className="tvh__herotext">
          <h1 className="tvh__title" data-tvh-title>
            {current.title}
          </h1>
          <span className="tvh__rule" aria-hidden="true" />
        </div>
        <Link
          ref={uebersichtRef}
          href="/tv/uebersicht"
          className="tvh__uebersicht"
          data-tvh-uebersicht
          onFocus={touch}
          onClick={touch}
        >
          <span className="tvh__uebersichtstext">Übersicht öffnen</span>
          <span className="tvh__uebersichtspfeil" aria-hidden="true">
            →
          </span>
        </Link>
      </section>

      <section
        className="tvh__stage"
        data-tvh-stage
        aria-live="polite"
        aria-label={current.title}
      >
        {current.id === "heute" ? (
          <BoardView board={data.board} onInput={touch} />
        ) : null}
        {current.id === "woche" ? <BoardView board={data.board} onInput={touch} /> : null}
        {current.id === "muell" ? <WasteView waste={data.waste} /> : null}
        {current.id === "kueche" ? <FoodView data={data} /> : null}
        {current.id === "spiele" ? <GamesView data={data} /> : null}
        {current.id === "karten" ? (
          <div className="tvh__karten">
            <div className="tvh__kartenhead">
              <p className="tvh__kartentext">
                {data.totalOpen === 0
                  ? "Nichts steht an."
                  : `${data.totalOpen} ${data.totalOpen === 1 ? "Aufgabe" : "Aufgaben"} offen`}
              </p>
              <Link className="tvh__cta" href="/tv/lobby" onFocus={touch}>
                Lobby öffnen
              </Link>
            </div>
            <ul className="tvh__row" role="list" aria-label="Bereiche">
              {START_CARDS.map((card, index) => {
                const active = index === activeCard;
                return (
                  <li key={card.slug} className="tvh__item">
                    <Link
                      ref={(element) => {
                        cardRefs.current[index] = element;
                      }}
                      href={card.href}
                      className={active ? "tvh__card is-active" : "tvh__card"}
                      data-tvh-card={card.slug}
                      data-tvs-card={card.slug}
                      data-active={active ? "true" : "false"}
                      aria-current={active ? "true" : undefined}
                      onFocus={() => {
                        if (activeCardRef.current !== index) {
                          setActiveCard(index);
                          activeCardRef.current = index;
                        }
                        touch();
                      }}
                      onClick={touch}
                    >
                      <span className="tvh__cardframe">
                        <img
                          className="tvh__cardimg"
                          src={startArt(card.slug).art}
                          width={1392}
                          height={752}
                          alt=""
                          loading="eager"
                          decoding="async"
                        />
                      </span>
                      <span className="tvh__cardlabel">{card.titel}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </section>

      <footer className="tvh__foot">
        <nav className="tvh__nav" aria-label="Ansichten" data-tvh-nav>
          {VIEWS.map((entry, index) => {
            const active = index === view;
            return (
              <button
                key={entry.id}
                type="button"
                className={active ? "tvh__navbtn is-active" : "tvh__navbtn"}
                data-tvh-navid={entry.id}
                aria-current={active ? "true" : undefined}
                onClick={() => goTo(index)}
              >
                {entry.label}
              </button>
            );
          })}
        </nav>
        <p className="tvh__hint" data-tvh-hint>
          {reduced ? "Wechsel nur per Taste" : "Wechselt alle 90 Sekunden"}
        </p>
      </footer>
    </main>
  );
}
