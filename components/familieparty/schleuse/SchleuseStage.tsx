"use client";

import { useEffect, useRef, useState } from "react";
import type {
  FamilyMinigamePhase,
  FamilyMinigameSluiceChamber,
  FamilyMinigameSluiceView,
} from "@/lib/familieparty/minigames/types";
import { familiepartyPracticeAction } from "@/lib/gameActions";
import styles from "./SchleuseStage.module.css";

type SoundKind = "gate" | "spill" | "mark" | "result";

interface Engine {
  context: AudioContext;
  setFlow: (count: number) => void;
  play: (kind: SoundKind) => void;
  close: () => void;
}

/** Wasserrauschen als Teppich, Tor-Rumpeln, Schwall und Signal; alles abschaltbar. */
function createEngine(): Engine | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const context = new Ctor();
  void context.resume();

  const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let last = 0;
  for (let index = 0; index < data.length; index += 1) {
    last = (last + (Math.random() * 2 - 1) * 0.04) * 0.994;
    data[index] = last;
  }

  const water = context.createBufferSource();
  water.buffer = noiseBuffer;
  water.loop = true;
  const waterFilter = context.createBiquadFilter();
  waterFilter.type = "lowpass";
  waterFilter.frequency.value = 640;
  const waterGain = context.createGain();
  waterGain.gain.value = 0;
  water.connect(waterFilter).connect(waterGain).connect(context.destination);
  water.start();

  let flow = -1;
  const setFlow = (count: number) => {
    if (count === flow) return;
    flow = count;
    const target = count === 0 ? 0 : Math.min(0.2, 0.06 + count * 0.025);
    waterGain.gain.setTargetAtTime(target, context.currentTime, 0.25);
  };

  const burst = (kind: SoundKind) => {
    const now = context.currentTime;
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    noise.connect(filter).connect(gain).connect(context.destination);

    if (kind === "gate") {
      filter.type = "lowpass";
      filter.frequency.value = 210;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      const low = context.createOscillator();
      const lowGain = context.createGain();
      low.type = "sine";
      low.frequency.setValueAtTime(58, now);
      low.frequency.linearRampToValueAtTime(38, now + 0.6);
      lowGain.gain.setValueAtTime(0.0001, now);
      lowGain.gain.linearRampToValueAtTime(0.22, now + 0.06);
      lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      low.connect(lowGain).connect(context.destination);
      low.start(now);
      low.stop(now + 0.75);
      noise.start(now);
      noise.stop(now + 0.72);
      return;
    }

    if (kind === "spill") {
      filter.type = "highpass";
      filter.frequency.value = 1100;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      noise.start(now);
      noise.stop(now + 0.92);
      return;
    }

    if (kind === "mark") {
      [784, 1046].forEach((frequency, index) => {
        const tone = context.createOscillator();
        const toneGain = context.createGain();
        tone.type = "triangle";
        tone.frequency.value = frequency;
        toneGain.gain.setValueAtTime(0.0001, now + index * 0.09);
        toneGain.gain.linearRampToValueAtTime(0.12, now + index * 0.09 + 0.03);
        toneGain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.09 + 0.55);
        tone.connect(toneGain).connect(context.destination);
        tone.start(now + index * 0.09);
        tone.stop(now + index * 0.09 + 0.6);
      });
      noise.disconnect();
      gain.disconnect();
      filter.disconnect();
      return;
    }

    filter.type = "lowpass";
    filter.frequency.value = 500;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    noise.start(now);
    noise.stop(now + 1.25);
    [392, 494, 587].forEach((frequency, index) => {
      const tone = context.createOscillator();
      const toneGain = context.createGain();
      tone.type = "triangle";
      tone.frequency.value = frequency;
      toneGain.gain.setValueAtTime(0.0001, now + index * 0.12);
      toneGain.gain.linearRampToValueAtTime(0.15, now + index * 0.12 + 0.05);
      toneGain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.12 + 1.3);
      tone.connect(toneGain).connect(context.destination);
      tone.start(now + index * 0.12);
      tone.stop(now + index * 0.12 + 1.35);
    });
  };

  return {
    context,
    setFlow,
    play: burst,
    close: () => {
      try {
        water.stop();
      } catch {
        // Schon gestoppt.
      }
      void context.close().catch(() => undefined);
    },
  };
}

function Krone() {
  return (
    <svg className={styles.krone} viewBox="0 0 48 32" aria-hidden="true" focusable="false">
      <path
        d="M3 28 L6 8 L17 18 L24 3 L31 18 L42 8 L45 28 Z"
        fill="currentColor"
        stroke="#f0d77a"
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
          if (status) status.textContent = shortStatus(chamber, live, "task", current.mark, current.scale);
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
      aria-label="Schleuse Horkheim: ein Bauwerk mit vier Kammern und einer Marke"
      onKeyDown={onKeyDown}
    >
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>Schleuse Horkheim</p>
          <h2 className={styles.title}>Schleusen-Wärter</h2>
        </div>
        <div className={styles.headRight}>
          {inPractice ? <p className={styles.practiceChip}>Proberunde – zählt nicht</p> : null}
          <div className={styles.clockBox}>
            <span className={styles.clockLabel}>{phase === "result" ? "Auswertung" : "Wasserzeit"}</span>
            <span
              ref={clockRef}
              className={styles.clock}
              style={urgent ? { color: "#f0a98a" } : undefined}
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
                aria-label={`${chamber.name}: ${Math.round(chamber.fill)} von ${view.mark} Zentimetern, ${chamber.status}`}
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
                  {shortStatus(chamber, chamber.fill, phase, view.mark, view.scale)}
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
            <p className={styles.solution}>{view.solution.replace(/(\d)\.(\d)/g, "$1,$2")}</p>
          ) : (
            <p className={styles.hint}>
              {inPractice
                ? "Proberunde: keine Taler, kein Rekord, kein Einfluss auf das Spiel."
                : "Halten füllt die Kammer. Loslassen stoppt das Wasser. Die Marke ist eingraviert."}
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
            {sound ? "Ton aus" : "Ton an"}
          </button>
          {inPractice && phase !== "result" ? (
            <form action={familiepartyPracticeAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="action" value="ueberspringen" />
              <button type="submit" className={styles.toolButton}>
                Übung überspringen
              </button>
            </form>
          ) : null}
        </div>
      </footer>

      <p className={styles.sr} role="status" aria-live="polite">
        {phase === "result" && winner
          ? `${winner.name} war am nächsten: ${cmText(winner.deviation)} Zentimeter Abweichung.`
          : phase === "task"
            ? `Noch ${secondsLeft} Sekunden. Marke bei ${view.mark} Zentimetern.`
            : ""}
      </p>

      {countdown !== null && phase === "countdown" ? (
        <div className={styles.countdown} role="status" aria-live="assertive">
          <div className={styles.countdownInner}>
            <span className={styles.countdownNumber}>{Math.max(1, Math.ceil(countdown))}</span>
            <p className={styles.countdownText}>Schieber auf</p>
            <p className={styles.countdownHint}>Drei Sekunden. Dann läuft das Wasser.</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
