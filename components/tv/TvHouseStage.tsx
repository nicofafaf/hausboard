"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BUMP_MS, changedPeople } from "@/lib/haushalt/feel";
import {
  CLOSE_MS,
  REVIEW_MS,
  WEEK_EVERY_MS,
  WEEK_MS,
  closeFor,
  shouldCatchUpClose,
  shouldShowClose,
  type CloseInfo,
  type WeekCard,
} from "@/lib/haushalt/abschluss";
import {
  STAGE_FULLSCREEN_AFTER_MS,
  STAGE_PAGE_MS,
  STAGE_ROTATE_MS,
  daysAgoLabel,
  fitRows,
  rotateList,
  visiblePeople,
  type StageTask,
  type TvHouseView,
} from "@/lib/haushalt/tvEvening";
import { playTone } from "@/lib/sound/tones";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";

/** So oft fragt der TV die Zahlen und Aufgaben nach. */
const POLL_MS = 1000;

/** Unter 1000 px zeigt die Bühne zwei Aufgaben statt fünf. */
const SMALL_TASKS = 2;

/** Tag, an dem „Heute geschafft“ zuletzt lief. */
const CLOSE_KEY = "hb-tv-close";

function clock(de: Intl.DateTimeFormat): string {
  return de.format(new Date());
}

function readShown(): string | null {
  try {
    return window.localStorage.getItem(CLOSE_KEY);
  } catch {
    return null;
  }
}

function writeShown(dayKey: string) {
  try {
    window.localStorage.setItem(CLOSE_KEY, dayKey);
  } catch {
    // Kein Speicher: dann kommt der Abschluss eben bei jedem Neuladen einmal.
  }
}

function StageTaskLine({ task }: { task: StageTask }) {
  return (
    <>
      <span className="tvh__tasktitle">{task.title}</span>
      <span className="tvh__taskmeta">
        <span className="tvh__taskpoints">
          {task.points} {task.points === 1 ? "Punkt" : "Punkte"}
        </span>
        <span>{task.areaName}</span>
        <span>
          {task.lastByName ? `zuletzt ${task.lastByName} · ${daysAgoLabel(task.lastDays)}` : "noch nie erledigt"}
        </span>
      </span>
    </>
  );
}

/** Die Punkte der Woche als ruhige Liste – Wochenkarte und Rückblick. */
function WeekRows({ card }: { card: WeekCard }) {
  return (
    <ul className="tvh__weeklist">
      {card.people.map((person) => (
        <li
          key={person.personId}
          className={`tvh__weekrow${card.mostNames.includes(person.name) ? " is-most" : ""}`}
        >
          <span className="tvh__weekname">{person.name}</span>
          <span className="tvh__weekpoints">{person.points}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Bühne „Haushalt“ am Abend: Kopf mit Datum und Uhr, dieselbe Zählung wie
 * /abend, drei Personen mit Balken und höchstens fünf Aufgaben. Die Liste
 * rückt alle 8 Sekunden eine Aufgabe weiter; nach 30 Sekunden ohne Eingabe
 * übernimmt das Vollbild mit vier Aufgaben je Seite. Alles endet, sobald die
 * Bühne den Zustand wechselt (Komponente wird abgebaut).
 *
 * Solange die Seite sichtbar ist, fragt die Bühne einmal je Sekunde nur die
 * Zahlen und Aufgaben nach. Fällt „muss heute weg“ auf 0, zeigt sie einmal je
 * Tag acht Sekunden „Heute geschafft“ – auch nachträglich, wenn der Fall
 * höchstens drei Stunden her ist. Sonntag ab 18:00 kommt alle fünf Minuten die
 * Wochenkarte. Unten rechts liegt der Knopf „Rückblick“.
 */
export default function TvHouseStage({
  view,
  dateLabel,
  dayKey,
  stamp,
  sound = false,
}: {
  view: TvHouseView;
  dateLabel: string;
  /** Berliner Kalendertag – entscheidet, ob der Abschluss schon lief. */
  dayKey: string;
  /** Stempel des ersten Bildes; gleiche Zahl heißt: nichts geändert. */
  stamp: string;
  /** Ton am TV: Vorgabe aus, je Person umstellbar. */
  sound?: boolean;
}) {
  const [live, setLive] = useState(view);
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(0);
  const [full, setFull] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [small, setSmall] = useState(false);
  const [wide, setWide] = useState(false);
  const [peopleOffset, setPeopleOffset] = useState(0);
  /** Runde AP: So viele Listenzeilen passen ganz auf den Schirm. */
  const [rows, setRows] = useState(1);
  const tasksRef = useRef<HTMLOListElement | null>(null);
  /** So viele Personenzeilen passen auf den Schirm. */
  const peopleLimit = wide ? 4 : 3;
  const [bump, setBump] = useState<Record<string, boolean>>({});
  const [close, setClose] = useState<CloseInfo | null>(null);
  const [week, setWeek] = useState<WeekCard | null>(null);
  const [review, setReview] = useState<0 | 1 | null>(null);
  const idle = useRef<number | null>(null);
  const lastPoints = useRef<Record<string, number>>({});
  const lastStamp = useRef(stamp);
  const mustBefore = useRef(view.mustCount);
  const openBefore = useRef(view.openCount);
  const closeTimer = useRef<number | null>(null);
  const weekTimer = useRef<number | null>(null);
  const weekShownAt = useRef(0);

  useEffect(() => setMounted(true), []);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      if (weekTimer.current) window.clearTimeout(weekTimer.current);
    },
    [],
  );

  // Schmale Bühne: gestapelte Spalten, zwei Aufgaben.
  useEffect(() => {
    const query = window.matchMedia("(max-width: 999px)");
    const apply = () => setSmall(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Mehr Personen als Zeilen: das Fenster rückt alle 8 s eine Zeile weiter.
  useEffect(() => {
    if (live.stage.length <= peopleLimit) return;
    const id = window.setInterval(() => setPeopleOffset((value) => value + 1), STAGE_ROTATE_MS);
    return () => window.clearInterval(id);
  }, [live.stage.length, peopleLimit]);

  // Breite Bühne: die Aufgabenliste zeigt drei Zeilen statt zwei.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1440px)");
    const apply = () => setWide(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Live: nur Zahlen und Aufgaben, nur wenn die Seite sichtbar ist.
  useEffect(() => {
    let alive = true;
    let timer: number | null = null;

    const schedule = () => {
      if (!alive) return;
      timer = window.setTimeout(tick, POLL_MS);
    };

    const tick = async () => {
      if (!alive) return;
      if (document.visibilityState !== "visible") {
        schedule();
        return;
      }
      try {
        const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { stamp?: string; view?: TvHouseView };
          if (alive && data.view && data.stamp && data.stamp !== lastStamp.current) {
            lastStamp.current = data.stamp;
            setLive(data.view);
          }
        }
      } catch {
        // Netz weg: nächster Versuch in einer Sekunde.
      }
      schedule();
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible" || !alive) return;
      if (timer) window.clearTimeout(timer);
      void tick();
    };

    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Ändert sich der Punktestand einer Person, leuchtet ihre Spalte 200 ms
  // mit einem Messing-Rand auf – einmal, kein Blinken.
  useEffect(() => {
    const changed = changedPeople(lastPoints.current, live.people);
    for (const person of live.people) lastPoints.current[person.personId] = person.points;
    if (changed.length === 0) return;
    setBump(Object.fromEntries(changed.map((id) => [id, true])));
    const id = window.setTimeout(() => setBump({}), BUMP_MS);
    return () => window.clearTimeout(id);
  }, [live.people]);

  // Acht Sekunden Abschluss, einmal je Tag, danach zurück zur Bühne.
  const showClose = useCallback(
    (info: CloseInfo) => {
      writeShown(dayKey);
      // Der Abschluss hat Vorrang vor der Wochenkarte.
      if (weekTimer.current) window.clearTimeout(weekTimer.current);
      setWeek(null);
      setClose(info);
      playTone("done", sound);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(() => setClose(null), CLOSE_MS);
    },
    [dayKey, sound],
  );

  // Tagesabschluss: beim Fall von Pflicht auf 0 oder von offen auf 0, einmal
  // je Tag.
  useEffect(() => {
    const beforeMust = mustBefore.current;
    const beforeOpen = openBefore.current;
    mustBefore.current = live.mustCount;
    openBefore.current = live.openCount;
    if (
      !shouldShowClose({
        dayKey,
        mustBefore: beforeMust,
        mustNow: live.mustCount,
        openBefore: beforeOpen,
        openNow: live.openCount,
        shownOn: readShown(),
      })
    ) {
      return;
    }
    const info = closeFor({
      mustCount: live.mustCount,
      openCount: live.openCount,
      lastDone: live.lastDone,
    });
    if (!info) return;
    showClose(info);
  }, [live.mustCount, live.openCount, live.lastDone, dayKey, showClose]);

  // Nachholen: Fiel es in den letzten drei Stunden auf 0, zeigt die Bühne den
  // Abschluss beim Start oder beim Zurückkommen einmal.
  useEffect(() => {
    if (close || review !== null) return;
    if (
      !shouldCatchUpClose({
        dayKey,
        mustNow: live.mustCount,
        clearedAt: live.clearedAt,
        now: Date.now(),
        shownOn: readShown(),
      })
    ) {
      return;
    }
    const info = closeFor({
      mustCount: live.mustCount,
      openCount: live.openCount,
      lastDone: live.lastDone,
    });
    if (info) showClose(info);
  }, [live.clearedAt, live.mustCount, live.openCount, live.lastDone, dayKey, close, review, showClose]);

  // Wochenkarte: Sonntag ab 18:00, acht Sekunden, alle fünf Minuten erneut.
  const weekKey = live.weekCard
    ? live.weekCard.people.map((person) => `${person.personId}:${person.points}`).join(",")
    : "";
  useEffect(() => {
    if (!weekKey || close || review !== null || !live.weekCard) return;
    const now = Date.now();
    if (weekShownAt.current !== 0 && now - weekShownAt.current < WEEK_EVERY_MS) return;
    weekShownAt.current = now;
    setWeek(live.weekCard);
    if (weekTimer.current) window.clearTimeout(weekTimer.current);
    weekTimer.current = window.setTimeout(() => setWeek(null), WEEK_MS);
  }, [weekKey, close, review, live.weekCard]);

  // Rückblick: „Heute“, dann „Diese Woche“, dann zurück. Jede Karte acht
  // Sekunden; eine Berührung geht sofort weiter.
  const nextReview = useCallback(() => {
    setReview((step) => (step === 0 ? 1 : null));
  }, []);

  useEffect(() => {
    if (review === null) return;
    const id = window.setTimeout(nextReview, REVIEW_MS);
    return () => window.clearTimeout(id);
  }, [review, nextReview]);

  // Uhr im Kopf: jede Sekunde, ohne die Seite neu zu laden.
  useEffect(() => {
    const format = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
    });
    setTime(clock(format));
    const id = window.setInterval(() => setTime(clock(format)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const tasks = small ? live.tasks.slice(0, SMALL_TASKS) : live.tasks;

  // Die Liste rückt nur in der normalen Bühne weiter.
  useEffect(() => {
    if (!live.started || full || tasks.length < 2) return;
    const id = window.setInterval(
      () => setOffset((value) => (value + 1) % tasks.length),
      STAGE_ROTATE_MS,
    );
    return () => window.clearInterval(id);
  }, [live.started, tasks.length, full]);

  // 30 Sekunden ohne Eingabe: Vollbild. Jede Eingabe setzt die Uhr zurück.
  useEffect(() => {
    if (!live.started) return;
    const arm = () => {
      if (idle.current) window.clearTimeout(idle.current);
      idle.current = window.setTimeout(() => setFull(true), STAGE_FULLSCREEN_AFTER_MS);
    };
    const reset = () => {
      setFull(false);
      arm();
    };
    arm();
    const events: (keyof WindowEventMap)[] = ["keydown", "pointerdown", "touchstart", "wheel"];
    for (const event of events) window.addEventListener(event, reset, { passive: true });
    return () => {
      if (idle.current) window.clearTimeout(idle.current);
      for (const event of events) window.removeEventListener(event, reset);
    };
  }, [live.started]);

  // Vollbild: Seite alle 10 Sekunden weiter.
  useEffect(() => {
    if (!full) return;
    setPage(0);
    if (live.pages.length < 2) return;
    const id = window.setInterval(
      () => setPage((value) => (value + 1) % live.pages.length),
      STAGE_PAGE_MS,
    );
    return () => window.clearInterval(id);
  }, [full, live.pages.length]);

  // Runde AL: Die Liste steht unter den Personen. Drei Zeilen auf breiten
  // Schirmen, sonst eine – die drei Personenzeilen mit je zwei Aufgaben
  // brauchen die Höhe. Sie rückt weiter wie bisher.
  // Runde AM: So viele Personenzeilen passen auf den Schirm.
  // Runde AN: Der Server schickt nur Personen mit offenen Aufgaben. Sind es
  // mehr als Zeilen, rückt das Fenster alle 8 s um eine Zeile weiter – nach
  // 24 s war jeder einmal dran.
  const stage = live.stage;
  const shown = visiblePeople(stage, peopleLimit, peopleOffset);

  const visible = rotateList(tasks, offset).slice(0, rows);
  const pageTasks = live.pages[page] ?? [];

  // Runde AP: Unten war Luft. Die Zeilen sind so hoch wie ihr Inhalt (kein
  // Strecken, kein Abschneiden). Darum nimmt die Bühne so viele Zeilen, wie mit
  // 16 px Luft ganz über die Unterkante des Schirms passen.
  useLayoutEffect(() => {
    const list = tasksRef.current;
    if (!list) return;
    const measure = () => {
      const first = list.firstElementChild as HTMLElement | null;
      if (!first) return;
      const rowHeight = first.getBoundingClientRect().height;
      if (rowHeight <= 0) return;
      // Die Liste endet über Leiste und Dock, nicht am Bildschirmrand.
      const dock = document.querySelector(".tvb__dock");
      const keys = document.querySelector(".tvkeys");
      const bottom = Math.min(
        dock ? dock.getBoundingClientRect().top : window.innerHeight,
        keys ? keys.getBoundingClientRect().top : window.innerHeight - 220,
      );
      const top = list.getBoundingClientRect().top;
      const available = bottom - 16 - top;
      const next = fitRows(available, rowHeight, tasks.length);
      setRows((current) => (current === next ? current : next));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [live.tasks, small, rows]);

  const todayRows = [...live.people].sort(
    (left, right) => right.today - left.today || left.name.localeCompare(right.name, "de"),
  );
  const todayTop = todayRows[0]?.today ?? 0;

  return (
    <section className={`tvh${full ? " is-full" : ""}`} aria-label="Haushalt am Abend">
      <header className="tvh__head">
        <div className="tvh__left">
          <p className="tvh__kicker"><Icon name="broom" size={26} variant="filled" /> Haushalt</p>
          <p className="tvh__date">{dateLabel}</p>
        </div>
        <div className="tvh__headend">
          {!full && !close && !week && review === null ? (
            <SekundaerKnopf type="button" className="tvh__review" onClick={() => setReview(0)}>
              <Icon name="book" size={24} /> Rückblick
            </SekundaerKnopf>
          ) : null}
          <p className="tvh__clock" aria-live="off">
            {time ?? "\u00a0"}
          </p>
        </div>
      </header>

      <p className="tvh__sentence">{live.sentence}</p>

      <div className="tvh__body">
        <section className="tvh__people" aria-label="Punkte diese Woche">
          {shown.map((column) => {
            const person = live.people.find((entry) => entry.personId === column.personId);
            if (!person) return null;
            const percent = Math.min(100, Math.round(person.percent * 100));
            return (
              <div
                key={column.personId}
                className={`tvh__person${bump[column.personId] ? " is-bump" : ""}`}
              >
                <div className="tvh__who">
                  <p className="tvh__name">{person.name}</p>
                  <p className="tvh__points">{person.points}</p>
                  <div className="tvh__bar" aria-hidden>
                    <span
                      className={person.percent >= 1 ? "is-full" : ""}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="tvh__expect">von {Math.round(person.expectation)}</p>
                </div>
                <ul className="tvh__next">
                  {column.tasks.map((task) => (
                    <li key={task.id} className={`tvh__nexttask${task.overdue ? " is-overdue" : ""}`}>
                      {task.title}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        {tasks.length === 0 ? null : (
          <ol ref={tasksRef} className="tvh__tasks" key={offset}>
            {visible.map((task) => (
              <li key={task.id} className={`tvh__task${task.overdue ? " is-overdue" : ""}`}>
                <StageTaskLine task={task} />
              </li>
            ))}
          </ol>
        )}
      </div>

      {close && mounted
        ? createPortal(
            <div className={`tvh__moment tvh__moment--${close.kind}`} role="presentation">
              <p className="tvh__momentkicker">Haushalt</p>
              <h1 className="tvh__momenttitle">{close.title}</h1>
              <p className="tvh__momentline">{close.line}</p>
              {close.personName ? <p className="tvh__momentwho">{close.personName}</p> : null}
              {close.whoLine ? <p className="tvh__momentwhoLine">{close.whoLine}</p> : null}
            </div>,
            document.body,
          )
        : null}

      {!close && week && review === null && mounted
        ? createPortal(
            <div className="tvh__moment tvh__moment--week" role="presentation">
              <p className="tvh__momentkicker">Woche</p>
              <WeekRows card={week} />
              <p className="tvh__momentline">{week.sentence}</p>
              <p className="tvh__weekmeta">
                Am meisten: {week.mostNames.join(", ")}
                {week.leastNames.length > 0 ? ` · Am wenigsten: ${week.leastNames.join(", ")}` : ""}
              </p>
            </div>,
            document.body,
          )
        : null}

      {review !== null && mounted
        ? createPortal(
            <div
              className="tvh__moment tvh__moment--review"
              role="presentation"
              onClick={nextReview}
            >
              {review === 0 ? (
                <>
                  <p className="tvh__momentkicker">Heute</p>
                  <ul className="tvh__weeklist">
                    {todayRows.map((person) => (
                      <li
                        key={person.personId}
                        className={`tvh__weekrow${todayTop > 0 && person.today === todayTop ? " is-most" : ""}`}
                      >
                        <span className="tvh__weekname">{person.name}</span>
                        <span className="tvh__weekpoints">
                          {person.today} {person.today === 1 ? "Punkt" : "Punkte"} · {person.doneToday}{" "}
                          {person.doneToday === 1 ? "Ding" : "Dinge"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="tvh__momentline">
                    {live.lastDone
                      ? `${live.lastDone.personName} hat das Letzte erledigt.`
                      : "Heute hat noch niemand etwas erledigt."}
                  </p>
                </>
              ) : (
                <>
                  <p className="tvh__momentkicker">Diese Woche</p>
                  {live.weekReview ? (
                    <>
                      <WeekRows card={live.weekReview} />
                      <p className="tvh__momentline">{live.weekReview.sentence}</p>
                      <p className="tvh__weekmeta">
                        Am meisten: {live.weekReview.mostNames.join(", ")}
                        {live.weekReview.leastNames.length > 0
                          ? ` · Am wenigsten: ${live.weekReview.leastNames.join(", ")}`
                          : ""}
                      </p>
                    </>
                  ) : (
                    <p className="tvh__momentline">Noch niemand im Haushalt.</p>
                  )}
                </>
              )}
            </div>,
            document.body,
          )
        : null}

      {full && mounted
        ? createPortal(
            <div className="tvh__full" role="presentation">
          <ul className="tvh__fullgrid">
            {pageTasks.map((task) => (
              <li key={task.id} className={`tvh__fulltask${task.overdue ? " is-overdue" : ""}`}>
                <span className="tvh__fulltitle">{task.title}</span>
                <span className="tvh__fullmeta">
                  <span>
                    {task.points} {task.points === 1 ? "Punkt" : "Punkte"}
                  </span>
                  <span>{task.personName ?? "gemeinsam"}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="tvh__pageno">
            {page + 1} / {live.pages.length}
          </p>
        </div>,
            document.body,
          )
        : null}
    </section>
  );
}
