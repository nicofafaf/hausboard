"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { armAudio, playTone } from "@/lib/sound/tones";
import { isTvStage, tvStagePath } from "@/lib/tv/buehne";
import type { ZugView } from "@/lib/zug/view";
import TvKeyart from "@/components/tv/TvKeyart";
import "./zug-tv.css";

const BG = "/art/keyart/start/zug-ziehen-detail.jpg";

/** Schritte der Zieh-Animation in Millisekunden (alle 0,3 bis 0,8 s). */
const INTRO_MS = 500;
const ENTER_MS = 450;
const FLIP_MS = 600;
const FLY_MS = 650;
const SETTLE_MS = 300;
const PERSON_MS = ENTER_MS + FLIP_MS + FLY_MS + SETTLE_MS; // 2000 ms
const OUTRO_MS = 450;
const POLL_DRAW_MS = 500;
const POLL_REMOTE_MS = 500;

type Phase = "leer" | "intro" | "draw" | "outro" | "result";
type CardPhase = "hidden" | "enter" | "flip" | "fly" | "landed";

function seenKey(weekKey: string): string {
  return `hausboard:zug:seen:${weekKey}`;
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {on ? (
        <>
          <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
          <path d="M18 6.5a7.6 7.6 0 0 1 0 11" />
        </>
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      )}
    </svg>
  );
}

/**
 * Der Wochenzug am TV im Keyart-Muster: vollflächiges Keyart, Kopf mit
 * Wortzeichen und Uhr, links Datum, Titel, Messingstrich, Status und Feld.
 * Unten die drei Personen als Karten mit Goldfokus (Pfeiltasten mit Umlauf),
 * in der Mitte die ziehende Karte. Nacheinander zieht jede Person eine Karte,
 * sie dreht sich und landet bei der Person. Am Ende steht die Verteilung
 * ruhig im Bild. Jederzeit mit der großen Taste überspringbar (auch mit OK
 * auf der Fernbedienung). Bei „Bewegung reduzieren“ entfällt die Animation.
 * Esc/Backspace führt außerhalb der Animation über TvBackMemory zurück;
 * während der Animation überspringt Esc die Bewegung.
 */
export default function TvZug({
  initial,
  sound,
  canStart,
}: {
  initial: ZugView;
  sound: boolean;
  /** Bewohner am TV: darf den Zug direkt mit „Jetzt ziehen“ starten. */
  canStart: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<ZugView>(initial);
  const [phase, setPhase] = useState<Phase>("leer");
  const [active, setActive] = useState(-1);
  const [fokus, setFokus] = useState(0);
  const [card, setCard] = useState<CardPhase>("hidden");
  const [landed, setLanded] = useState<number[]>([]);
  const [fly, setFly] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [reduced, setReduced] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const viewRef = useRef<ZugView>(initial);
  const phaseRef = useRef<Phase>("leer");
  const soundRef = useRef(sound);
  const reducedRef = useRef(false);
  const timers = useRef<number[]>([]);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const colRefs = useRef<(HTMLElement | null)[]>([]);
  const skipRef = useRef<() => void>(() => undefined);
  const startRef = useRef<(next: ZugView) => void>(() => undefined);
  const landingFocus = useRef(false);

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    armAudio();
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      reducedRef.current = query.matches;
      setReduced(query.matches);
    };
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const markSeen = useCallback((next: ZugView) => {
    if (!next.drawId) return;
    try {
      window.sessionStorage.setItem(seenKey(next.weekKey), next.drawId);
    } catch {
      // Kein Speicher im Browser: die Animation läuft dann eben beim Neuladen.
    }
  }, []);

  const showResult = useCallback(
    (next: ZugView) => {
      clearTimers();
      viewRef.current = next;
      setView(next);
      setPhase("result");
      setActive(-1);
      setCard("hidden");
      setLanded(next.people.map((_, index) => index));
      landingFocus.current = true;
      markSeen(next);
    },
    [clearTimers, markSeen],
  );

  const skip = useCallback(() => {
    if (phaseRef.current === "result" || phaseRef.current === "leer") return;
    showResult(viewRef.current);
  }, [showResult]);

  skipRef.current = skip;

  const startAnimation = useCallback(
    (next: ZugView) => {
      clearTimers();
      viewRef.current = next;
      setView(next);
      setLanded([]);
      setActive(-1);
      setCard("hidden");
      if (!next.drawId) {
        setPhase("leer");
        return;
      }
      if (reducedRef.current) {
        showResult(next);
        return;
      }

      setPhase("intro");
      playTone("tvSwitch", soundRef.current, 0.6);

      let at = INTRO_MS;
      next.people.forEach((_, index) => {
        const enterAt = at;
        timers.current.push(
          window.setTimeout(() => {
            setPhase("draw");
            setActive(index);
            setCard("enter");
          }, enterAt),
        );
        timers.current.push(window.setTimeout(() => setCard("flip"), enterAt + ENTER_MS));
        timers.current.push(window.setTimeout(() => setCard("fly"), enterAt + ENTER_MS + FLIP_MS));
        timers.current.push(
          window.setTimeout(() => {
            setCard("landed");
            setLanded((current) => (current.includes(index) ? current : [...current, index]));
            playTone("done", soundRef.current, 0.7);
          }, enterAt + ENTER_MS + FLIP_MS + FLY_MS),
        );
        at += PERSON_MS;
      });

      timers.current.push(
        window.setTimeout(() => {
          setPhase("outro");
          setActive(-1);
          setCard("hidden");
        }, at),
      );
      timers.current.push(
        window.setTimeout(() => {
          showResult(viewRef.current);
        }, at + OUTRO_MS),
      );
    },
    [clearTimers, showResult],
  );

  startRef.current = startAnimation;

  /** Große TV-Taste „Jetzt ziehen“: startet den Zug und zeigt die Animation. */
  const startDraw = async () => {
    if (starting) return;
    setStarting(true);
    setStartError(null);
    try {
      const res = await fetch("/api/tv/zug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as
        | { view?: ZugView; error?: string }
        | null;
      if (!res.ok || !data?.view) {
        setStartError(data?.error ?? "Das hat nicht geklappt. Versuche es erneut.");
        return;
      }
      startAnimation(data.view);
    } catch {
      setStartError("Keine Verbindung. Versuche es erneut.");
    } finally {
      setStarting(false);
    }
  };

  // Erster Start: gespeichertes Ergebnis direkt zeigen, neues Ergebnis ziehen.
  useEffect(() => {
    const current = viewRef.current;
    if (!current.drawId) {
      setPhase("leer");
      return;
    }
    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(seenKey(current.weekKey)) === current.drawId;
    } catch {
      alreadySeen = false;
    }
    if (alreadySeen) showResult(current);
    else startAnimation(current);
  }, [showResult, startAnimation]);

  // Neuer Zug vom Handy: der TV liest den Stand und startet die Animation.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/zug", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { view?: ZugView };
        if (!alive || !data.view) return;
        const incoming = data.view;
        if (incoming.drawId !== viewRef.current.drawId) {
          startRef.current(incoming);
        }
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_DRAW_MS);
    void tick();
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  // Fernbedienung: OK überspringt die Animation, Bereichswechsel führt zurück.
  useEffect(() => {
    let alive = true;
    let lastSeq: number | null = null;
    let wasZug = false;
    const tick = async () => {
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          stage?: string;
          remote?: { seq?: number };
        };
        if (!alive) return;
        if (data.stage === "zug") wasZug = true;
        else if (wasZug) {
          router.push(isTvStage(data.stage) ? tvStagePath(data.stage) : "/tv/buehne");
          return;
        }
        const seq = typeof data.remote?.seq === "number" ? data.remote.seq : null;
        if (seq === null) return;
        if (lastSeq === null) {
          lastSeq = seq;
          return;
        }
        if (seq !== lastSeq) {
          lastSeq = seq;
          if (phaseRef.current !== "result" && phaseRef.current !== "leer") skipRef.current();
        }
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_REMOTE_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [router]);

  // Karte fliegt zur Person: Ziel aus der Karte/Personenfläche messen.
  useEffect(() => {
    if (card !== "fly" || active < 0) return;
    const cardEl = cardRef.current;
    const colEl = colRefs.current[active];
    if (!cardEl || !colEl) return;
    const cardBox = cardEl.getBoundingClientRect();
    const colBox = colEl.getBoundingClientRect();
    setFly({
      dx: colBox.left + colBox.width / 2 - (cardBox.left + cardBox.width / 2),
      dy: colBox.top + Math.min(190, colBox.height * 0.3) - (cardBox.top + cardBox.height / 2),
    });
  }, [card, active]);

  // Fokus: im Zustand leer/result liegt er auf der ersten Personen-Karte,
  // solange kein Aktionsknopf (z. B. „Jetzt ziehen“) den Vorrang hat.
  useEffect(() => {
    if (phase !== "leer" && phase !== "result") return;
    if (landingFocus.current) {
      landingFocus.current = false;
      setFokus(0);
      colRefs.current[0]?.focus({ preventScroll: true });
      return;
    }
    const current = document.activeElement as HTMLElement | null;
    if (current?.hasAttribute?.("data-zug-btn") || current?.closest?.("[data-tvka-home]")) return;
    if (!current || !current.closest?.(".tvzug__col")) colRefs.current[fokus]?.focus({ preventScroll: true });
  }, [phase, fokus]);

  // Steuerkreuz: links/rechts wechselt den Fokus (Knöpfe bzw. Personen-Karten),
  // Enter/Leertaste/Esc überspringt die Animation.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const animating = phase === "intro" || phase === "draw" || phase === "outro";
      if (animating && (event.key === "Enter" || event.key === " " || event.key === "Escape" || event.key === "Backspace")) {
        const target = event.target as HTMLElement | null;
        if (target && target.tagName === "BUTTON") return;
        event.preventDefault();
        skipRef.current();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tvka [data-zug-btn]"));
        if (buttons.length >= 2) {
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const step = event.key === "ArrowRight" ? 1 : -1;
          const nextIndex = (index + step + buttons.length) % buttons.length;
          buttons[nextIndex]?.focus();
          event.preventDefault();
          return;
        }
        if (animating) return;
        const cols = viewRef.current.people.length;
        if (cols === 0) return;
        const step = event.key === "ArrowRight" ? 1 : -1;
        const next = (fokus + step + cols) % cols;
        event.preventDefault();
        setFokus(next);
        colRefs.current[next]?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, fokus]);

  const animating = phase === "intro" || phase === "draw" || phase === "outro";
  const activePerson = active >= 0 ? view.people[active] : null;
  const activeTasks = activePerson
    ? activePerson.tasks.filter((task) => task.scope === "SHARED").slice(0, 4)
    : [];

  const status =
    phase === "leer" || !view.drawId
      ? `KW ${view.weekNumber} · ${view.weekRange} · Noch kein Zug.`
      : phase === "result"
        ? `KW ${view.weekNumber} · Gezogen, Lauf ${view.run}.`
        : `KW ${view.weekNumber} · Karten werden gezogen.`;

  const feld = `${view.people.length} ${view.people.length === 1 ? "Person" : "Personen"}`;

  function beiTaste(event: React.KeyboardEvent<HTMLElement>) {
    const laeuft = phaseRef.current === "intro" || phaseRef.current === "draw" || phaseRef.current === "outro";
    if (!laeuft) return;
    if (event.key === "Escape" || event.key === "Backspace") {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === "BUTTON") return;
      event.preventDefault();
      skipRef.current();
    }
  }

  const cardClass = [
    "tvzug__card",
    card === "hidden" ? "is-hidden" : "",
    card === "enter" ? "is-enter" : "",
    card === "flip" ? "is-flip" : "",
    card === "fly" ? "is-fly" : "",
    card === "landed" ? "is-landed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const buttons = (
    <div className="tvzug__tools">
      {phase === "leer" && view.drawId === null && canStart ? (
        <button
          type="button"
          data-zug-btn
          className="tvka-btn tvka-btn--primary tvzug__btn tvzug__btn--primary"
          onClick={() => void startDraw()}
          disabled={starting}
          autoFocus
        >
          {starting ? "Zieht" : "Jetzt ziehen"}
        </button>
      ) : null}
      {phase === "result" && canStart && view.canRestart ? (
        <button
          type="button"
          data-zug-btn
          className="tvka-btn tvka-btn--brass tvzug__btn"
          onClick={() => void startDraw()}
          disabled={starting}
        >
          {starting ? "Zieht" : "Einmal neu ziehen"}
        </button>
      ) : null}
      {animating ? (
        <button
          type="button"
          data-zug-btn
          className="tvka-btn tvka-btn--brass tvzug__btn"
          onClick={skip}
          autoFocus
        >
          Überspringen
        </button>
      ) : null}
      {phase === "result" ? (
        <button
          type="button"
          data-zug-btn
          className="tvka-btn tvka-btn--brass tvzug__btn"
          onClick={() => startAnimation(viewRef.current)}
        >
          Erneut ansehen
        </button>
      ) : null}
      <p className={sound ? "tvzug__sound is-on" : "tvzug__sound"} aria-label={sound ? "Ton an" : "Ton aus"}>
        <SpeakerIcon on={sound} />
        {sound ? "Ton an" : "Ton aus"}
      </p>
    </div>
  );

  return (
    <TvKeyart
      page="zug"
      titel="Wochenzug"
      status={status}
      feld={feld}
      bg={BG}
      aktiv={phase === "result" || phase === "leer" ? view.people[fokus]?.personId ?? "" : activePerson?.personId ?? ""}
      ariaLabel={`Wochenzug am TV, KW ${view.weekNumber}`}
      onKeyDown={beiTaste}
      footer={buttons}
    >
      <div className="tvzug" data-phase={phase} data-reduced={reduced ? "true" : "false"}>
        <div className="tvzug__room" aria-label="Verteilung">
          {view.people.map((person, index) => {
            const isLanded = phase === "result" || landed.includes(index);
            const isDrawing = phase === "draw" && active === index;
            const isFocus = (phase === "leer" || phase === "result") && fokus === index;
            const isActive = isDrawing || isFocus;
            return (
              <article
                key={person.personId}
                ref={(element) => {
                  colRefs.current[index] = element;
                }}
                className={[
                  "tvzug__col tvka-card",
                  isActive ? "is-active" : "",
                  isLanded ? "is-landed" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-col={index}
                data-person={person.personId}
                data-tvka-card={person.personId}
                data-active={isActive ? "true" : "false"}
                tabIndex={phase === "leer" || phase === "result" ? 0 : -1}
                aria-current={isActive ? "true" : undefined}
                aria-label={`${person.name}${isLanded ? `, ${person.points} Punkte` : ""}`}
                onFocus={() => {
                  if (fokus !== index) setFokus(index);
                }}
              >
                <h2 className="tvzug__name">{person.name}</h2>
                {isLanded && view.drawId ? (
                  <>
                    <p className="tvzug__points">
                      {person.points} {person.points === 1 ? "Punkt" : "Punkte"}
                    </p>
                    {person.tasks.length > 0 ? (
                      <ul className="tvzug__tasks">
                        {person.tasks.map((task) => (
                          <li
                            key={task.taskId}
                            className={task.scope === "PRIVATE" ? "tvzug__task is-private" : "tvzug__task"}
                          >
                            <span className="tvzug__tasktitle">{task.title}</span>
                            <span className="tvzug__taskmeta">
                              <strong>{task.points}</strong> Pkt.
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <p className={person.hasDuty ? "tvzug__duty" : "tvzug__duty is-free"}>
                      <small>{person.hasDuty ? "Gerät" : "Diese Woche"}</small>
                      {person.duty}
                    </p>
                  </>
                ) : (
                  <p className="tvzug__wait">
                    {isDrawing ? "Zieht eine Karte" : phase === "leer" ? "Wartet auf den Zug" : "Wartet"}
                  </p>
                )}
              </article>
            );
          })}

          {animating && activePerson ? (
            <div className="tvzug__stage" aria-hidden>
              <div
                ref={cardRef}
                className={cardClass}
                style={{ ["--fly-dx" as string]: `${fly.dx}px`, ["--fly-dy" as string]: `${fly.dy}px` }}
              >
                <div className="tvzug__cardinner">
                  <div className="tvzug__face tvzug__face--back">
                    <p className="tvzug__cardbrand">HausBoard</p>
                    <p className="tvzug__cardkw">Wochenzug · KW {view.weekNumber}</p>
                  </div>
                  <div className="tvzug__face tvzug__face--front">
                    <p className="tvzug__cardname">{activePerson.name}</p>
                    <p className="tvzug__cardpoints">
                      {activePerson.points} {activePerson.points === 1 ? "Punkt" : "Punkte"}
                    </p>
                    <ul className="tvzug__cardtasks">
                      {activeTasks.map((task) => (
                        <li key={task.taskId}>{task.title}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {phase === "leer" ? (
            <p className="tvzug__hint" role={startError ? "alert" : undefined}>
              {startError
                ? startError
                : canStart
                  ? "Noch kein Zug. Tippe auf „Jetzt ziehen“, um die Wochenaufgaben zu verteilen."
                  : "Noch kein Zug. Starte ihn am Handy in der Fernbedienung unter „Zug“."}
            </p>
          ) : startError ? (
            <p className="tvzug__hint" role="alert">
              {startError}
            </p>
          ) : null}
        </div>
      </div>
    </TvKeyart>
  );
}
