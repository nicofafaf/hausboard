"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FigurSvg from "@/components/figur/FigurSvg";
import Begruessung from "@/components/begruessung/Begruessung";
import type { DiaData, DiaSlideId } from "@/lib/tv/diashow";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/** Gleiche Werte wie in lib/tv/diashow.ts; hier lokal, damit der Client kein Servermodul lädt. */
const DIA_SLIDE_MS = 12_000;
const DIA_FADE_MS = 600;
const DIA_PAUSE_MS = 600_000;

type ZielId = "haus" | "heute" | "spiele";

const ZIELE: Array<{ id: ZielId; label: string; href: string }> = [
  { id: "haus", label: "Haus", href: "/tv/haus" },
  { id: "heute", label: "Heute", href: "/tv" },
  { id: "spiele", label: "Spiele", href: "/tv/spiele" },
];

function ZielSymbol({ id }: { id: ZielId }) {
  if (id === "haus") {
    return (
      <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden="true" focusable="false">
        <path
          d="M5 19 20 6l15 13v14a1 1 0 0 1-1 1H23V24h-6v10H6a1 1 0 0 1-1-1Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === "heute") {
    return (
      <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden="true" focusable="false">
        <circle cx="20" cy="20" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const x1 = 20 + Math.cos(rad) * 11;
          const y1 = 20 + Math.sin(rad) * 11;
          const x2 = 20 + Math.cos(rad) * 15;
          const y2 = 20 + Math.sin(rad) * 15;
          return (
            <line
              key={angle}
              x1={x1.toFixed(1)}
              y1={y1.toFixed(1)}
              x2={x2.toFixed(1)}
              y2={y2.toFixed(1)}
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          );
        })}
        <rect x="6" y="32" width="28" height="3" rx="1.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden="true" focusable="false">
      <rect
        x="7"
        y="7"
        width="26"
        height="26"
        rx="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <circle cx="15" cy="15" r="2.6" fill="currentColor" />
      <circle cx="25" cy="15" r="2.6" fill="currentColor" />
      <circle cx="15" cy="25" r="2.6" fill="currentColor" />
      <circle cx="25" cy="25" r="2.6" fill="currentColor" />
      <circle cx="20" cy="20" r="2.6" fill="currentColor" />
    </svg>
  );
}

function formatClock(now: Date): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Berlin",
    }).format(now);
  } catch {
    return "--:--";
  }
}

function slideIdsOf(data: DiaData): DiaSlideId[] {
  const ids: DiaSlideId[] = ["wer-was", "was-kommt", "heute-im-haus", "gemeinsam"];
  if (data.isSunday) ids.push("rueckblick");
  ids.push("ruhiges-bild", "uhr");
  return ids;
}

const SLIDE_LABEL: Record<DiaSlideId, string> = {
  "wer-was": "Wer hat was",
  "was-kommt": "Was kommt",
  "heute-im-haus": "Heute im Haus",
  gemeinsam: "Gemeinsam offen",
  rueckblick: "Sonntagsrückblick",
  "ruhiges-bild": "Ruhiges Bild",
  uhr: "Uhr",
};

export default function TvDiashow({ data }: { data: DiaData }) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const slides = useMemo(() => slideIdsOf(data), [data]);
  const [index, setIndex] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const [reduced, setReduced] = useState(false);
  const [offline, setOffline] = useState(false);
  const [pauseUntil, setPauseUntil] = useState<number | null>(null);
  const [goal, setGoal] = useState<ZielId>("heute");
  const goalRefs = useRef<Record<ZielId, HTMLAnchorElement | null>>({
    haus: null,
    heute: null,
    spiele: null,
  });
  const indexRef = useRef(0);
  indexRef.current = index;
  const goalRef = useRef<ZielId>("heute");
  goalRef.current = goal;

  const paused = pauseUntil !== null;
  const slide = slides[Math.min(index, slides.length - 1)] ?? "wer-was";

  useEffect(() => {
    const tick = () => setUhr(formatClock(new Date()));
    tick();
    const id = window.setInterval(tick, 5_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(Boolean(query.matches));
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    const online = () => setOffline(false);
    const offlineHandler = () => setOffline(true);
    setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offlineHandler);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offlineHandler);
    };
  }, []);

  // Der TV meldet sich bei der Fernbedienung regelmäßig als Startfläche, damit
  // das Handy nicht fälschlich „TV nicht verbunden“ zeigt und die Aktionen
  // (u. a. „Offene Aufgaben am TV“) sichtbar bleiben.
  useEffect(() => {
    const send = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            report: { stage: "start", title: "Start", hint: "", volume: 6, paused: false, screenOn: true },
          }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: der nächste Herzschlag versucht es wieder.
      }
    };
    void send();
    const id = window.setInterval(() => void send(), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Fokus startet immer auf „Heute“.
  useEffect(() => {
    setGoal("heute");
    goalRef.current = "heute";
    goalRefs.current.heute?.focus({ preventScroll: true });
  }, [data.dayKey]);

  // Eine Folie 12 Sekunden; solange pausiert, bleibt sie stehen.
  useEffect(() => {
    if (pauseUntil !== null) {
      const remaining = pauseUntil - Date.now();
      if (remaining <= 0) {
        setPauseUntil(null);
        return;
      }
      const id = window.setTimeout(() => setPauseUntil(null), remaining);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, DIA_SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [index, pauseUntil, slides.length]);

  const pause = useCallback(() => {
    setPauseUntil(Date.now() + DIA_PAUSE_MS);
  }, []);

  const moveFocus = useCallback((direction: 1 | -1) => {
    const current = ZIELE.findIndex((ziel) => ziel.id === goalRef.current);
    const next = ZIELE[(current + direction + ZIELE.length) % ZIELE.length];
    goalRef.current = next.id;
    setGoal(next.id);
    goalRefs.current[next.id]?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const link = target?.closest<HTMLAnchorElement>("a[data-tvh-navid]") ?? null;

      if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        moveFocus(key === "ArrowRight" ? 1 : -1);
        return;
      }
      if (key === "Escape" || key === "Backspace" || key === "GoBack" || key === "BrowserBack" || key === "XF86Back") {
        event.preventDefault();
        event.stopPropagation();
        if (goalRef.current !== "heute") {
          goalRef.current = "heute";
          setGoal("heute");
          goalRefs.current.heute?.focus({ preventScroll: true });
          router.push("/tv");
        }
        return;
      }
      if (key === " " || key === "Spacebar" || key === "OK" || key === "Select") {
        event.preventDefault();
        event.stopPropagation();
        pause();
        return;
      }
      if (key === "Enter") {
        const navid = link?.getAttribute("data-tvh-navid");
        if (navid === "heute" || !navid) {
          event.preventDefault();
          event.stopPropagation();
          pause();
        }
        // Haus/Spiele: nativer Klick auf das Ziel.
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [moveFocus, pause, router]);

  // Berührung am Handy oder Tipp pausiert 10 Minuten.
  useEffect(() => {
    const onActivity = () => pause();
    const onPointer = (event: PointerEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("a[data-tvh-navid]")) return; // Klick auf ein Ziel navigiert selbst
      pause();
    };
    window.addEventListener("tv-activity", onActivity);
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener("touchstart", onActivity, { passive: true });
    return () => {
      window.removeEventListener("tv-activity", onActivity);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("touchstart", onActivity);
    };
  }, [pause]);

  const clockStyle = useMemo(
    () => ({ transitionDuration: reduced ? "0s" : `${DIA_FADE_MS}ms` }),
    [reduced],
  );

  return (
    <main
      className="tvd"
      data-tvh-root
      data-tvs-root
      data-tvh-view={slide}
      data-tvh-slide={slide}
      data-tvh-slide-index={index}
      data-tvh-view-index={index}
      data-tvh-paused={paused ? "true" : "false"}
      data-tvh-pause-bis={pauseUntil ? String(pauseUntil) : ""}
      data-tvh-reduced={reduced ? "true" : "false"}
      aria-label="HausBoard"
    >
      <header className="tvd__kopf">
        <p className="tvd__marke">HausBoard</p>
        <p className="tvd__ansage" data-tvh-ansage data-tvh-ansage-art={data.ansage.art}>
          <FigurSvg figur={data.ansage.figur} pose="stehen" className="tvd__ansage-figur" />
          <span className="tvd__ansage-text">{s(data.ansage.text)}</span>
        </p>
        <time className="tvd__uhr" dateTime={uhr} aria-label={s("Uhrzeit {uhr}", { uhr })}>
          {uhr}
        </time>
      </header>

      <div className="tvd__buehne" aria-live="polite">
        {slides.map((id, folieIndex) => {
          const active = folieIndex === index;
          return (
            <section
              key={id}
              className={`tvd__folie tvd__folie--${id}${active ? " is-active" : ""}`}
              data-tvh-folie={id}
              data-active={active ? "true" : "false"}
              aria-hidden={active ? undefined : true}
              aria-label={s(SLIDE_LABEL[id])}
              style={clockStyle}
            >
              {id === "wer-was" ? (
                <div className="tvd__wer" data-tvh-slide-wer>
                  <div className="tvd__spalten">
                    {data.columns.map((column) => (
                      <div key={column.id} className="tvd__spalte" data-tvh-column={column.name}>
                        <h2 className="tvd__spaltenname">{column.name}</h2>
                        {column.tasks.length === 0 ? (
                          <p className="tvd__leer">{s("nichts offen")}</p>
                        ) : (
                          <ul className="tvd__liste">
                            {column.tasks.map((task, taskIndex) => (
                              <li
                                key={task.id}
                                className={`tvd__task${task.overdue ? " is-overdue" : ""}`}
                                data-tvh-task={task.id}
                                data-tvh-overdue={task.overdue ? "true" : "false"}
                                style={reduced ? undefined : { animationDelay: `${taskIndex * 80}ms` }}
                              >
                                <span className="tvd__task-titel">{task.title}</span>
                                <span className="tvd__task-meta">
                                  {s(task.room)} · {s(task.dueLabel)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {id === "was-kommt" ? (
                <div className="tvd__was" data-tvh-slide-was>
                  {data.termine.length === 0 ? (
                    <p className="tvd__leer tvd__leer--gross">{s("diese Woche nichts")}</p>
                  ) : (
                    <ul className="tvd__termine">
                      {data.termine.map((termin, terminIndex) => (
                        <li
                          key={`${termin.dateLabel}-${termin.title}`}
                          className={`tvd__termin${terminIndex === 0 ? " is-first" : ""}`}
                          data-tvh-termin={termin.title}
                        >
                          <span className="tvd__termin-datum">{termin.dateLabel}</span>
                          <span className="tvd__termin-titel">{termin.title}</span>
                          <span className="tvd__termin-zusatz">{s(termin.extra)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              {id === "heute-im-haus" ? (
                <div className="tvd__heute" data-tvh-slide-heute>
                  <div className="tvd__zuhause" data-tvh-zuhause>
                    {data.home.length === 0 ? (
                      <p className="tvd__leer">{s("niemand zuhause")}</p>
                    ) : (
                      data.home.map((person) => (
                        <div key={person.id} className="tvd__person" data-tvh-home={person.id}>
                          <FigurSvg figur={person.figur} pose="stehen" className="tvd__figur" label={s("Figur {name}", { name: person.name })} />
                          <span className="tvd__person-name">{person.name}</span>
                        </div>
                      ))
                    )}
                    {data.fotos.length > 0 ? (
                      <ul className="tvd__fotos" data-tvh-fotos>
                        {data.fotos.map((foto) => (
                          <li key={foto.id} className="tvd__foto-item">
                            <img
                              className="tvd__foto"
                              src={foto.src}
                              alt={foto.name}
                              width={108}
                              height={72}
                              loading="eager"
                              decoding="async"
                              data-tvh-foto-person={foto.id}
                            />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {data.urlaub.length > 0 ? (
                      <div className="tvd__urlaub" data-tvh-urlaub>
                        {data.urlaub.map((person) => (
                          <p key={person.id} className="tvd__urlaub-zeile" data-tvh-urlaub-person={person.id}>
                            {person.name} · {s(person.label)}
                          </p>
                        ))}
                      </div>
                    ) : null}
                    {data.wochenplanHeute ? (
                      <p className="tvd__wochenplan" data-tvh-wochenplan={data.wochenplanHeute}>
                        <span className="tvd__wochenplan-tag">{s("Heute")}</span>
                        <span className="tvd__wochenplan-task">{data.wochenplanHeute}</span>
                      </p>
                    ) : null}
                  </div>
                  <div className="tvd__essen" data-tvh-essen>
                    {data.tagesessen ? (
                      <article className="tvd__tagesessen" data-tvh-tagesessen>
                        <img className="tvd__essen-bild" src={data.tagesessen.bild} alt="" decoding="async" />
                        <p className="tvd__essen-text" data-tvh-tagesessen-name>
                          {data.tagesessen.name}
                        </p>
                        <p className="tvd__essen-tipp" data-tvh-tagesessen-tipp>
                          {s(data.tagesessen.zutatenHinweis)}
                        </p>
                      </article>
                    ) : data.foodLines.length === 0 ? (
                      <p className="tvd__essen-text">{s("Kein Essen geplant")}</p>
                    ) : (
                      data.foodLines.slice(0, 2).map((line, lineIndex) => (
                        <p key={lineIndex} className="tvd__essen-text">
                          {line}
                        </p>
                      ))
                    )}
                  </div>
                  <div className="tvd__zahlen" data-tvh-zahlen>
                    <div className="tvd__zahlblock">
                      <span className="tvd__zahl" data-tvh-offen>
                        {data.openCount}
                      </span>
                      <span className="tvd__zahllabel">{s("offen")}</span>
                    </div>
                    <div className="tvd__zahlblock">
                      <span
                        className={`tvd__zahl${data.overdueCount > 0 ? " is-overdue" : ""}`}
                        data-tvh-ueberfaellig
                      >
                        {data.overdueCount}
                      </span>
                      <span className="tvd__zahllabel">{s("überfällig")}</span>
                    </div>
                  </div>
                </div>
              ) : null}

              {id === "gemeinsam" ? (
                <div className="tvd__gemeinsam" data-tvh-slide-gemeinsam>
                  {data.shared.length === 0 ? (
                    <p className="tvd__leer tvd__leer--gross">{s("nichts gemeinsam offen")}</p>
                  ) : (
                    <ul className="tvd__liste tvd__liste--gemeinsam">
                      {data.shared.map((task) => (
                        <li key={task.id} className="tvd__shared" data-tvh-shared={task.id}>
                          <span className="tvd__shared-titel">{task.title}</span>
                          <span className="tvd__shared-rechts">
                            {task.personId ? (
                              <FigurSvg figur={task.figur} pose="stehen" className="tvd__shared-figur" />
                            ) : null}
                            <span className="tvd__shared-punkte">{task.points}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              {id === "rueckblick" && data.rueckblick ? (
                <div className="tvd__rueckblick" data-tvh-slide-rueckblick>
                  <h2 className="tvd__rueckblick-titel">{s("Sonntagsrückblick")}</h2>
                  <p className="tvd__rueckblick-zeile" data-tvh-rueckblick-geschafft>
                    {s("Diese Woche geschafft: {n}", { n: data.rueckblick.totalDone })}
                  </p>
                  <ul className="tvd__rueckblick-personen">
                    {data.rueckblick.people.map((person) => (
                      <li key={person.personId} data-tvh-rueckblick-person={person.name}>
                        {s("{name}: {n} geschafft, {p} Punkte, Serie {s}", { name: person.name, n: person.done, p: person.points, s: person.streak })}
                      </li>
                    ))}
                  </ul>
                  <p className="tvd__rueckblick-zeile" data-tvh-rueckblick-taler>
                    {s("Taler gesamt: {n}", { n: data.rueckblick.totalTaler })}
                  </p>
                  <p className="tvd__rueckblick-zeile" data-tvh-rueckblick-top>
                    {s("Am meisten geschafft: {name}", { name: data.rueckblick.topName ?? s("niemand") })}
                  </p>
                  <p className="tvd__rueckblick-next" data-tvh-rueckblick-next>
                    {data.rueckblick.nextWeek.length > 0
                      ? s("Nächste Woche: {liste}", { liste: data.rueckblick.nextWeek.join(", ") })
                      : s("Nächste Woche: nichts offen")}
                  </p>
                </div>
              ) : null}

              {id === "ruhiges-bild" ? (
                <div className="tvd__bild" data-tvh-slide-bild>
                  <img className="tvd__bild-img" src={data.image} alt="" />
                  <div className="tvd__bild-dunkel" aria-hidden="true" />
                  <p className="tvd__bild-datum" data-tvh-bild-datum>
                    {data.dateLong}
                  </p>
                  <time className="tvd__bild-uhr" data-tvh-bild-uhr dateTime={uhr}>
                    {uhr}
                  </time>
                </div>
              ) : null}

              {id === "uhr" ? (
                <div className="tvd__uhrfolie" data-tvh-slide-uhr>
                  <time className="tvd__grossuhr" data-tvh-grosse-uhr dateTime={uhr}>
                    {uhr}
                  </time>
                  <p className="tvd__uhrdatum" data-tvh-uhrdatum>
                    {data.weekdayDate}
                  </p>
                  <p className="tvd__uhrtermin" data-tvh-uhrtermin>
                    {data.nextTermin ?? s("Keine Termine")}
                  </p>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      {offline ? (
        <p className="tvd__offline" data-tvh-offline role="status">
          {s("Offline – letzter Stand.")}
        </p>
      ) : null}

      <nav className="tvd__leiste" data-tvh-nav aria-label={s("Ziele")}>
        {ZIELE.map((ziel) => (
          <Link
            key={ziel.id}
            href={ziel.href}
            ref={(element) => {
              goalRefs.current[ziel.id] = element;
            }}
            className={`tvd__ziel${goal === ziel.id ? " is-focus" : ""}`}
            data-tvh-navid={ziel.id}
            aria-current={ziel.id === "heute" ? "page" : undefined}
            onFocus={() => {
              goalRef.current = ziel.id;
              setGoal(ziel.id);
            }}
            onClick={(event) => {
              if (ziel.id === "heute") {
                event.preventDefault();
                pause();
              }
            }}
          >
            <ZielSymbol id={ziel.id} />
            <span className="tvd__ziel-label">{s(ziel.label)}</span>
          </Link>
        ))}
      </nav>

      <Begruessung
        geraet="tv"
        tagKey={data.dayKey}
        personen={data.figuren.map((person) => ({ id: person.id, name: person.name, figur: person.figur }))}
        autoSchliessenMs={12000}
      />
    </main>
  );
}
