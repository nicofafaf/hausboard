"use client";

/**
 * Runde BC: die fünf Flaggschiff-Minispiele bekommen eigene TV-Bühnen.
 *
 * Jede Bühne hat eine Hauptsache im Bild, einen eigenen Aufbau, eine eigene
 * Bewegung und einen eigenen kurzen Klang. Alles ist CSS und SVG aus diesem
 * Repo; keine Fotos, keine Fremddateien. Text bleibt bei mindestens 28 px.
 */

import { useEffect } from "react";
import styles from "./FlagshipStage.module.css";
import { Z05Duell } from "../zustand/Z05Duell";
import type { FamilyMinigameTvView } from "@/lib/familieparty/minigames/types";

type StagePhase = "countdown" | "task" | "result" | "other";

const percent = (value: string | undefined, fallback = 0) => {
  const number = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(100, number));
};

type CueKind = "tor" | "glocke" | "bass" | "blitz" | "atem" | "spur" | "gleich" | "band" | "signal" | "korn";

/** Ein kurzer Klang je Bühne: nur Oszillatoren, keine Dateien. */
function playCue(kind: CueKind) {
  try {
    type Ctor = typeof AudioContext;
    const g = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
    const Ctx = g.AudioContext ?? g.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = 0.045;
    master.connect(ctx.destination);
    const tone = (freq: number, start: number, length: number, type: OscillatorType) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(1, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + length);
      osc.connect(gain).connect(master);
      osc.start(now + start);
      osc.stop(now + start + length + 0.05);
    };
    if (kind === "tor") {
      tone(196, 0, 0.5, "sine");
      tone(147, 0.12, 0.7, "sine");
    } else if (kind === "glocke") {
      tone(880, 0, 0.9, "sine");
      tone(1320, 0.01, 0.6, "sine");
    } else if (kind === "bass") {
      tone(72, 0, 0.35, "sine");
      tone(72, 0.4, 0.35, "sine");
    } else if (kind === "blitz") {
      tone(1046, 0, 0.12, "square");
      tone(1568, 0.16, 0.2, "square");
    } else if (kind === "atem") {
      tone(330, 0, 0.9, "sine");
      tone(440, 0.3, 0.9, "sine");
    } else if (kind === "spur") {
      tone(523, 0, 0.18, "triangle");
      tone(659, 0.2, 0.18, "triangle");
      tone(784, 0.4, 0.24, "triangle");
    } else if (kind === "gleich") {
      tone(392, 0, 0.22, "sine");
      tone(392, 0.001, 0.22, "triangle");
    } else if (kind === "band") {
      tone(262, 0, 1.2, "sine");
      tone(392, 0.6, 0.8, "sine");
    } else if (kind === "signal") {
      tone(880, 0, 0.1, "square");
      tone(660, 0.14, 0.1, "square");
      tone(988, 0.28, 0.12, "square");
    } else {
      tone(440, 0, 0.14, "triangle");
      tone(587, 0.18, 0.14, "triangle");
      tone(440, 0.36, 0.14, "triangle");
    }
    window.setTimeout(() => {
      void ctx.close();
    }, 1600);
  } catch {
    // Ton ist Zugabe; ohne Erlaubnis des Browsers bleibt es still.
  }
}

const CUE: Record<string, CueKind> = {
  schleusenwaerter: "tor",
  glockentakt: "glocke",
  basstakt: "bass",
  blitzduell: "blitz",
  blindstopp: "atem",
  spurfolge: "spur",
  gleichklang: "gleich",
  halteband: "band",
  signalwechsel: "signal",
  saatkorb: "korn",
};

export function FlagshipStage({
  view,
  phase,
  countdown,
}: {
  view: FamilyMinigameTvView;
  phase: StagePhase;
  countdown: number | null;
}) {
  const cue = CUE[view.gameId];
  useEffect(() => {
    if (phase !== "task" || !cue) return;
    playCue(cue);
  }, [phase, cue, view.gameId]);

  const inPlay = phase === "task" || phase === "countdown";
  const duellSpieler = view.players.slice(0, 2);

  return (
    <div className={styles.stage} data-phase={phase} data-game={view.gameId}>
      {view.gameId === "blitzduell" && phase !== "result" && duellSpieler.length >= 2 ? (
        <Z05Duell
          links={{ name: duellSpieler[0].name }}
          rechts={{ name: duellSpieler[1].name }}
          runde="Blitzduell · Best of 3"
          aktiv={inPlay}
        />
      ) : null}
      {phase === "countdown" && countdown !== null ? (
        <p className={styles.countdown} aria-live="assertive">
          {countdown}
        </p>
      ) : null}

      {view.gameId === "schleusenwaerter" ? <GateStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "glockentakt" ? <BellStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "basstakt" ? <BassStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "blitzduell" ? <BlitzStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "blindstopp" ? <BlindStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "spurfolge" ? <SpurStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "gleichklang" ? <GleichStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "halteband" ? <BandStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "signalwechsel" ? <SignalStage view={view} inPlay={inPlay} /> : null}
      {view.gameId === "saatkorb" ? <SaatStage view={view} inPlay={inPlay} /> : null}

      {phase === "result" && view.solution ? (
        <p className={styles.solution}>{view.solution}</p>
      ) : null}
      {phase !== "result" && view.detail ? <p className={styles.detail}>{view.detail}</p> : null}
    </div>
  );
}

/* --- 1. Schleusen-Wärter: ein Tor, das Wasser steigt -------------------- */

function GateStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const targets = view.cells.map((cell) => Number(String(cell.label).replace(/^\d+\.\s*/, "")) || 64);
  const fills = view.players.map((row) => Math.max(0, Math.min(100, percent(row.value))));
  const level = Math.max(18, fills.length ? Math.max(...fills) : 0);
  const mark = targets[0];
  const waterTop = 372 - (344 * (inPlay ? level : 42)) / 100;
  return (
    <div className={styles.gate}>
      <figure className={styles.gate__stage}>
        <svg viewBox="0 0 760 420" role="img" aria-label="Schleusenkammer mit Pegel und Marke">
          <defs>
            <linearGradient id="bc-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c9a227" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#c9a227" stopOpacity="0.16" />
            </linearGradient>
          </defs>
          <rect x="18" y="18" width="724" height="384" rx="16" className={styles.gate__frame} />
          <rect x="48" y="44" width="588" height="332" rx="8" className={styles.gate__waterbed} />
          <rect
            x="48"
            y={waterTop}
            width="588"
            height={376 - waterTop}
            rx="6"
            fill="url(#bc-water)"
            className={inPlay ? styles.gate__water : undefined}
          />
          <line x1="48" x2="636" y1={372 - (344 * mark) / 100} y2={372 - (344 * mark) / 100} className={styles.gate__mark} />
          <text x="366" y={372 - (344 * mark) / 100 - 12} className={styles.gate__marklabel}>
            Marke {mark}
          </text>
          <g className={styles.gate__bars}>
            {[0, 1, 2, 3, 4].map((bar) => (
              <rect key={bar} x="322" y={74 + bar * 58} width="76" height="12" rx="6" />
            ))}
          </g>
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <line x1="636" x2="660" y1={44 + 83 * tick} y2={44 + 83 * tick} className={styles.gate__tick} />
              <text x="700" y={54 + 83 * tick} className={styles.gate__ticklabel}>
                {100 - tick * 25}
              </text>
            </g>
          ))}
        </svg>
        <figcaption className={styles.gate__caption}>
          {view.headline} · Marke {mark}
        </figcaption>
      </figure>

      <div className={styles.gate__side}>
        <ol className={styles.goals} aria-label="Drei Tore">
          {view.cells.map((cell, index) => (
            <li key={cell.label} className={styles.goal}>
              <span>Tor {index + 1}</span>
              <strong>{targets[index]}</strong>
            </li>
          ))}
        </ol>
        <ul className={styles.lanes} aria-label="Spielerstatus">
          {view.players.map((row) => (
            <li key={row.playerId} className={styles.lane}>
              <strong>{row.name}</strong>
              <span className={styles.lane__bar}>
                <i style={{ height: `${Math.max(4, percent(row.value))}%` }} />
              </span>
              <span className={styles.lane__status}>{row.status}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* --- 2. Glocken-Takt: sechzehn Glocken unter einem Bogen ---------------- */

function BellStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const pattern = view.cells.map((cell) => Number(cell.label) || 1);
  return (
    <div className={styles.bell}>
      <div className={styles.bell__tower} aria-hidden="true">
        <svg viewBox="0 0 900 190">
          <path d="M40 184 V150 a410 118 0 0 1 820 0 V184" className={styles.bell__arch} />
          {[0, 1, 2, 3].map((bell) => (
            <g key={bell} className={inPlay ? styles.bell__swing : undefined} style={{ transformOrigin: `${315 + bell * 90}px 96px` }}>
              <path
                d={`M${315 + bell * 90} 96 q24 24 18 58 h-36 q-6 -34 18 -58 z`}
                className={styles.bell__shape}
              />
              <circle cx={315 + bell * 90} cy={160} r="6" className={styles.bell__clapper} />
            </g>
          ))}
          <text x="60" y="176" className={styles.bell__caption}>
            vier Glocken · ein Muster
          </text>
        </svg>
      </div>
      <ol className={styles.bell__row} aria-label="Muster der sechzehn Schläge">
        {pattern.map((bell, index) => (
          <li
            key={`${bell}-${index}`}
            className={`${styles.bell__cell}${index >= 12 ? ` ${styles.bell__cellLast}` : ""}${view.cells[index]?.tone === "active" ? ` ${styles["is-active"]}` : ""}`}
            data-bell={bell}
          >
            <span>{bell}</span>
          </li>
        ))}
      </ol>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 3. Bass-Takt: eine lange Schlagreihe mit Gegenrhythmus ------------- */

function BassStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const beats = view.cells;
  return (
    <div className={styles.bass}>
      <div className={styles.bass__drum} aria-hidden="true">
        <span className={inPlay ? styles.bass__skin : undefined} />
        <span className={styles.bass__rim} />
      </div>
      <div className={styles.bass__tape}>
        <p className={styles.bass__label}>Schlag 1 bis 16 · ruhig halten</p>
        <ol className={styles.bass__row} aria-label="Schläge 1 bis 16">
          {beats.slice(0, 16).map((cell, index) => (
            <li key={index} className={`${styles.bass__beat} ${styles[`is-${cell.tone}`] ?? ""}`}>
              <span>{index + 1}</span>
            </li>
          ))}
        </ol>
        <p className={styles.bass__label}>Ab Schlag 16 · Gegenrhythmus</p>
        <ol className={styles.bass__row} aria-label="Schläge 16 bis 24">
          {beats.slice(16).map((cell, index) => (
            <li key={index} className={`${styles.bass__beat} ${styles.bass__beatAlt} ${styles[`is-${cell.tone}`] ?? ""}`}>
              <span>{index + 17}</span>
            </li>
          ))}
        </ol>
      </div>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 4. Blitzduell: zwei Karten und ein Signal -------------------------- */

function BlitzStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const signal = view.cells.find((cell) => String(cell.label).includes("JETZT"));
  const armed = Boolean(signal && signal.tone !== "hidden");
  const round = String(view.cells[0]?.label ?? "");
  return (
    <div className={styles.blitz}>
      <div className={`${styles.blitz__signal}${armed && inPlay ? ` ${styles.blitz__signalArmed}` : ""}`} aria-live="polite">
        <span className={styles.blitz__round}>{round}</span>
        <strong>{armed ? "JETZT" : "WARTEN"}</strong>
        <span className={styles.blitz__hint}>{armed ? "Tippen" : "Nicht tippen"}</span>
      </div>
      <ul className={styles.blitz__cards} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.blitz__card} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
            <b>{row.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 5. Blind-Stopp: ein atmender Kreis ohne Uhr ------------------------ */

function BlindStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  return (
    <div className={styles.blind}>
      <div className={styles.blind__ring} aria-hidden="true">
        <span className={inPlay ? styles.blind__breath : styles.blind__rest} />
        <span className={styles.blind__target} />
        <span className={styles.blind__core}>5,00 s</span>
      </div>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
            <b>{row.value}</b>
          </li>
        ))}
      </ul>
      <p className={styles.blind__note}>{view.instruction}</p>
    </div>
  );
}


/* --- 6. Spurfolge: sechs Tritte auf einer Messingspur ---------------- */

function SpurStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const schritte = view.cells.map((cell) => Number(cell.label) || 1);
  const aktiv = view.cells.findIndex((cell) => cell.tone === "active");
  return (
    <div className={styles.spur}>
      <ol className={styles.spur__path} aria-label="Sechs Schritte der Spur">
        {schritte.map((feld, index) => (
          <li
            key={index}
            className={`${styles.spur__step}${index === aktiv ? ` ${styles["is-active"]}` : ""}`}
            data-feld={feld}
          >
            <span className={styles.spur__dot} />
            <b>{feld}</b>
            <small>{index + 1}</small>
          </li>
        ))}
      </ol>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 7. Gleichklang: Stimmen treffen sich in der Mitte ---------------- */

function GleichStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  return (
    <div className={styles.gleich}>
      <div className={`${styles.gleich__ring}${inPlay ? ` ${styles.gleich__ringLive}` : ""}`} aria-hidden="true">
        <span>gemeinsam</span>
      </div>
      <ol className={styles.gleich__rounds} aria-label="Fünf Runden">
        {view.cells.map((cell, index) => (
          <li key={cell.label} className={`${styles.gleich__round}${cell.tone === "active" ? ` ${styles["is-active"]}` : ""}`}>
            <span>{index + 1}</span>
          </li>
        ))}
      </ol>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 8. Halteband: ein wanderndes Band und ein Zeiger ------------------ */

function BandStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  return (
    <div className={styles.band}>
      <div className={styles.band__track} aria-hidden="true">
        <span className={`${styles.band__zone}${inPlay ? ` ${styles.band__zoneLive}` : ""}`} />
        {view.players.map((row, index) => (
          <span
            key={row.playerId}
            className={styles.band__needle}
            style={{ left: `${Math.max(2, Math.min(98, percent(row.value)))}%`, top: `${28 + index * 34}px` }}
          />
        ))}
        {[0, 25, 50, 75, 100].map((mark) => (
          <span key={mark} className={styles.band__tick} style={{ left: `${mark}%` }}>
            {mark}
          </span>
        ))}
      </div>
      <ol className={styles.band__marks} aria-label="Zeitmarken">
        {view.cells.map((cell) => (
          <li key={cell.label} className={`${styles.band__mark}${cell.tone === "active" ? ` ${styles["is-active"]}` : ""}`}>
            {cell.label}
          </li>
        ))}
      </ol>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 9. Signalwechsel: ein großes Zeichen, das wechselt ---------------- */

const SIGNAL_SHAPE: Record<string, string> = { Kreis: "Kreis", Kreuz: "Kreuz", Strich: "Strich" };

function SignalStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const aktuell = view.cells.find((cell) => cell.tone === "active")?.label ?? "Kreis";
  const form = SIGNAL_SHAPE[String(aktuell)] ?? "Kreis";
  return (
    <div className={styles.signal}>
      <div className={`${styles.signal__face}${inPlay ? ` ${styles.signal__faceLive}` : ""}`} aria-live="polite">
        <svg viewBox="0 0 200 200" role="img" aria-label={`Aktuelles Zeichen: ${form}`}>
          {form === "Kreis" ? <circle cx="100" cy="100" r="62" /> : null}
          {form === "Kreuz" ? <path d="M52 52 L148 148 M148 52 L52 148" /> : null}
          {form === "Strich" ? <path d="M52 100 H148" /> : null}
        </svg>
        <strong>{form}</strong>
      </div>
      <ol className={styles.signal__history} aria-label="Zeichenfolge">
        {view.cells.slice(-14).map((cell, index) => (
          <li key={index} className={`${styles.signal__slot}${cell.tone === "active" ? ` ${styles["is-active"]}` : ""}`}>
            {String(cell.label).slice(0, 1)}
          </li>
        ))}
      </ol>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 10. Saatkorb: zwanzig Körner, keine Uhr -------------------------- */

function SaatStage({ view, inPlay }: { view: FamilyMinigameTvView; inPlay: boolean }) {
  const gefangen = view.players.length && view.players[0].status
    ? Number(String(view.players[0].status).split("/")[0])
    : 0;
  return (
    <div className={styles.saat}>
      <div className={styles.saat__scene} aria-hidden="true">
        <div className={styles.saat__sky}>
          {view.cells.map((cell, index) => (
            <span
              key={index}
              className={`${styles.saat__seed}${cell.tone === "good" ? ` ${styles["is-good"]}` : ""}${cell.tone === "active" ? ` ${styles["is-active"]}` : ""}`}
              style={{ left: `${5 + (index % 20) * 4.6}%`, top: `${22 + (index % 2) * 30}px` }}
            />
          ))}
        </div>
        <div className={styles.saat__basket}>
          <span>{Number.isFinite(gefangen) ? gefangen : 0} / {view.cells.length}</span>
        </div>
      </div>
      <ul className={styles.chips} aria-label="Spielerstatus">
        {view.players.map((row) => (
          <li key={row.playerId} className={`${styles.chip} ${styles[`is-${row.tone}`] ?? ""}`}>
            <strong>{row.name}</strong>
            <span>{row.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
