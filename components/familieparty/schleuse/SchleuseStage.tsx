"use client";

import { useEffect, useRef, useState } from "react";
import type {
  FamilyMinigamePhase,
  FamilyMinigameSluiceChamber,
  FamilyMinigameSluiceView,
} from "@/lib/familieparty/minigames/types";
import { familiepartyPracticeAction } from "@/lib/gameActions";
import styles from "./SchleuseStage.module.css";
import { spieleHausTon } from "@/lib/audio/toene";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

type SoundKind = "gate" | "spill" | "mark" | "result";

interface Engine {
  setFlow: (count: number) => void;
  play: (kind: SoundKind) => void;
  close: () => void;
}

/** Runde 47: alle Töne kommen aus dem HausBoard-Klang-Satz, kein Dauerteppich. */
function createEngine(): Engine | null {
  if (typeof window === "undefined") return null;
  const map: Record<SoundKind, "rundeStart" | "falsch" | "richtig" | "sieg"> = {
    gate: "rundeStart",
    spill: "falsch",
    mark: "richtig",
    result: "sieg",
  };
  return {
    setFlow() {},
    play(kind) {
      const ziel = map[kind];
      if (ziel) spieleHausTon(ziel);
    },
    close() {},
  };
}

function Krone() {
  return (
    <svg className={styles.krone} viewBox="0 0 48 32" aria-hidden="true" focusable="false">
      <path
        d="M3 28 L6 8 L17 18 L24 3 L31 18 L42 8 L45 28 Z"
        fill="currentColor"
        stroke="#c9a227"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="5" y="27" width="38" height="4" rx="1.6" fill="currentColor" />
    </svg>
  );
}

function cmText(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

function shortStatus(
  chamber: FamilyMinigameSluiceChamber,
  fill: number,
  phase: FamilyMinigamePhase,
  mark: number,
  scale: number,
): string {
  if (phase === "result") {
    const rank = chamber.rank ?? 0;
    return `${rank}. · ${cmText(chamber.deviation)} cm`;
  }
  if (chamber.spilled || fill >= scale) return "übergelaufen";
  if (fill === 0) return "Schieber zu";
  const diff = Math.round(Math.abs(fill - mark));
  if (diff <= 2) return "an der Marke";
  return fill < mark ? `${diff} cm unter` : `${diff} cm über`;
}

export default function SchleuseStage({
  view,
  phase,
  countdown,
  inPractice,
  code,
}: {
  view: FamilyMinigameSluiceView;
  phase: FamilyMinigamePhase;
  countdown: number | null;
  inPractice: boolean;
  code: string;
}) {
  const s = sFuer(useSprache());
  const [sound, setSound] = useState(false);
  const engineRef = useRef<Engine | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const skewRef = useRef(0);
  const chamberRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const waterRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const cmRefs = useRef<Record<string, HTMLElement | null>>({});
  const statusRefs = useRef<Record<string, HTMLElement | null>>({});
  const clockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    skewRef.current = view.at - Date.now();
  }, [view.at]);

  useEffect(() => {
    if (!sound) {
      engineRef.current?.close();
      engineRef.current = null;
      return;
    }
    engineRef.current = createEngine();
    return () => {
      engineRef.current?.close();
      engineRef.current = null;
    };
  }, [sound]);

  useEffect(() => {
    if (phase !== "result") return;
    engineRef.current?.play("result");
    if (clockRef.current) clockRef.current.textContent = "0:00";
  }, [phase]);

  useEffect(() => {
    if (phase !== "task") return;
    let frame = 0;
    let lastText = 0;
    let lastClock = 0;
    let prevHolding = new Set<string>();
    let prevSpilled = new Set<string>();
    const marked = new Set<string>();

    const tick = (time: number) => {
      const current = viewRef.current;
      const now = Date.now() + skewRef.current;
      let flowing = 0;
      for (const chamber of current.chambers) {
        const live = chamber.holding
          ? Math.min(current.scale, chamber.fill + chamber.rate * (Math.max(0, now - chamber.at) / 1000))
          : chamber.fill;
        const percent = Math.max(0, Math.min(98, (live / current.scale) * 100));
        const node = chamberRefs.current[chamber.playerId];
        if (node) {
          node.style.setProperty("--pegel", `${percent.toFixed(2)}%`);
          node.dataset.flowing = chamber.holding && live < current.scale ? "true" : "false";
          if (chamber.spilled || live >= current.scale) node.dataset.spilled = "true";
        }
        if (chamber.holding && live < current.scale) flowing += 1;

        const wasHolding = prevHolding.has(chamber.playerId);
        if (wasHolding && !chamber.holding) {
          const node = chamberRefs.current[chamber.playerId];
          if (node) {
            delete node.dataset.splash;
            void node.offsetWidth;
            node.dataset.splash = "true";
            window.setTimeout(() => {
              if (node.dataset.splash === "true") delete node.dataset.splash;
            }, 700);
          }
        }

        const isSpilled = chamber.spilled || live >= current.scale;
        if (isSpilled && !prevSpilled.has(chamber.playerId)) {
          prevSpilled.add(chamber.playerId);
          engineRef.current?.play("spill");
        }
        if (
          !isSpilled &&
          live > 0 &&
          Math.abs(live - current.mark) <= 2 &&
          !marked.has(chamber.playerId)
        ) {
          marked.add(chamber.playerId);
          engineRef.current?.play("mark");
        }

        if (time - lastText > 110) {
          const cm = cmRefs.current[chamber.playerId];
          if (cm) cm.textContent = String(Math.round(live));
          const status = statusRefs.current[chamber.playerId];
          if (status) status.textContent = s(shortStatus(chamber, live, "task", current.mark, current.scale));
        }
      }

      if (flowing > 0) {
        current.chambers.forEach((chamber) => {
          if (chamber.holding && !prevHolding.has(chamber.playerId)) {
            engineRef.current?.play("gate");
          }
        });
      }
      prevHolding = new Set(current.chambers.filter((chamber) => chamber.holding).map((chamber) => chamber.playerId));
      engineRef.current?.setFlow(flowing);

      if (time - lastClock > 240 && clockRef.current) {
        const left = Math.max(0, Math.ceil((current.endsAt - now) / 1000));
        clockRef.current.textContent = `0:${String(left).padStart(2, "0")}`;
      }
      if (time - lastText > 110) lastText = time;
      if (time - lastClock > 240) lastClock = time;
      frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      engineRef.current?.setFlow(0);
    };
  }, [phase]);

  const secondsLeft = phase === "result" ? 0 : Math.max(0, Math.ceil((view.endsAt - Date.now() - skewRef.current) / 1000));
  const urgent = secondsLeft <= 8 && phase === "task";
  const winner = view.chambers.find((chamber) => chamber.winner) ?? null;

  const ordered = [...view.chambers].sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9));

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = ordered.findIndex((chamber) => chamberRefs.current[chamber.playerId] === document.activeElement);
    if (index === -1) return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + ordered.length) % ordered.length;
    chamberRefs.current[ordered[next].playerId]?.focus();
  };

  return (
    <section
      className={styles.scene}
      aria-label={s("Schleuse Horkheim: ein Bauwerk mit vier Kammern und einer Marke")}
      onKeyDown={onKeyDown}
    >
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>{s("Schleuse Horkheim")}</p>
          <h2 className={styles.title}>{s("Schleusen-Wärter")}</h2>
        </div>
        <div className={styles.headRight}>
          {inPractice ? <p className={styles.practiceChip}>{s("Proberunde – zählt nicht")}</p> : null}
          <div className={styles.clockBox}>
            <span className={styles.clockLabel}>{s(phase === "result" ? "Auswertung" : "Wasserzeit")}</span>
            <span
              ref={clockRef}
              className={styles.clock}
              style={urgent ? { color: "#f2efe9" } : undefined}
              aria-hidden="true"
            >
              0:{String(secondsLeft).padStart(2, "0")}
            </span>
          </div>
        </div>
      </header>

      <div className={styles.werk}>
        <div className={styles.torBlock} data-open={phase === "result"} aria-hidden="true">
          <div className={styles.torFluegel} />
          <div className={styles.torLicht} />
        </div>

        <ol className={styles.kammern}>
          {view.chambers.map((chamber) => {
            const close = chamber.tone === "close" || (!chamber.spilled && Math.abs(chamber.fill - view.mark) <= 2);
            return (
              <li
                key={chamber.playerId}
                ref={(node) => {
                  chamberRefs.current[chamber.playerId] = node;
                }}
                className={styles.kammer}
                data-flowing={chamber.holding ? "true" : "false"}
                data-spilled={chamber.spilled ? "true" : undefined}
                data-close={close ? "true" : undefined}
                data-open={phase === "result" ? "true" : undefined}
                data-winner={chamber.winner ? "true" : undefined}
                style={{
                  ["--pegel" as string]: `${Math.min(98, chamber.fillPercent)}%`,
                  ["--mark" as string]: `${chamber.markPercent}%`,
                }}
                tabIndex={0}
                aria-label={`${chamber.name}: ${s("{a} von {b} Zentimetern", { a: Math.round(chamber.fill), b: view.mark })}, ${s(chamber.status)}`}
              >
                <div className={styles.steg}>
                  <h3 className={styles.name}>{chamber.name}</h3>
                  <p className={styles.pegel} data-close={close ? "true" : undefined} aria-hidden="true">
                    <strong
                      ref={(node) => {
                        cmRefs.current[chamber.playerId] = node;
                      }}
                    >
                      {Math.round(chamber.fill)}
                    </strong>
                    <small>cm</small>
                  </p>
                  <span className={styles.einlass} aria-hidden="true">
                    <i />
                    <i />
                  </span>

                </div>

                <div className={styles.schacht}>
                  {chamber.winner ? <Krone /> : null}
                  <div
                    ref={(node) => {
                      waterRefs.current[chamber.playerId] = node;
                    }}
                    className={styles.wasser}
                  />
                  <div className={styles.schwall} aria-hidden="true" />
                  <span className={styles.spritzer} aria-hidden="true" />
                  <div className={styles.ueberlauf} aria-hidden="true" />
                  <div className={styles.marke} aria-hidden="true">
                    <span>{view.mark}</span>
                  </div>

                </div>

                <p
                  className={styles.status}
                  ref={(node) => {
                    statusRefs.current[chamber.playerId] = node;
                  }}
                >
                  {s(shortStatus(chamber, chamber.fill, phase, view.mark, view.scale))}
                </p>
              </li>
            );
          })}
        </ol>

        <div className={styles.torBlock} data-open={phase === "result"} aria-hidden="true">
          <div className={styles.torFluegel} />
          <div className={styles.torLicht} />
        </div>

        <div className={styles.gelaender} aria-hidden="true" />
        <div className={styles.kanal} aria-hidden="true" />

        <div className={styles.holm} aria-hidden="true" />
      </div>

      <footer className={styles.foot}>
        <div>
          {phase === "result" && view.solution ? (
            <p className={styles.solution}>{s(view.solution).replace(/(\d)\.(\d)/g, "$1,$2")}</p>
          ) : (
            <p className={styles.hint}>
              {inPractice
                ? s("Proberunde: keine Ruhm, kein Rekord, kein Einfluss auf das Spiel.")
                : s("Halten füllt die Kammer. Loslassen stoppt das Wasser. Die Marke ist eingraviert.")}
            </p>
          )}
          {phase === "result" ? (
            <p className={styles.hint}>
              {ordered
                .map((chamber) => `${chamber.rank ?? "-"}. ${chamber.name} ${cmText(chamber.deviation)} cm${chamber.rank === ordered.length ? " · Trostpunkte +2" : ""}`)
                .join("  ·  ")}
            </p>
          ) : null}
        </div>
        <div className={styles.tools}>
          <button
            type="button"
            className={styles.toolButton}
            aria-pressed={sound}
            onClick={() => setSound((value) => !value)}
          >
            {s(sound ? "Ton aus" : "Ton an")}
          </button>
          {inPractice && phase !== "result" ? (
            <form action={familiepartyPracticeAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="action" value="ueberspringen" />
              <button type="submit" className={styles.toolButton}>
                {s("Übung überspringen")}
              </button>
            </form>
          ) : null}
        </div>
      </footer>

      <p className={styles.sr} role="status" aria-live="polite">
        {phase === "result" && winner
          ? s("{name} war am nächsten: {cm} Zentimeter Abweichung.", { name: winner.name, cm: cmText(winner.deviation) })
          : phase === "task"
            ? s("Noch {n} Sekunden. Marke bei {m} Zentimetern.", { n: secondsLeft, m: view.mark })
            : ""}
      </p>

      {countdown !== null && phase === "countdown" ? (
        <div className={styles.countdown} role="status" aria-live="assertive">
          <div className={styles.countdownInner}>
            <span className={styles.countdownNumber}>{Math.max(1, Math.ceil(countdown))}</span>
            <p className={styles.countdownText}>{s("Schieber auf")}</p>
            <p className={styles.countdownHint}>{s("Drei Sekunden. Dann läuft das Wasser.")}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
