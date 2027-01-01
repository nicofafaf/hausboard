"use client";

/**
 * W5 P1: Timer am TV. Ruhiger Countdown mit großen Ziffern für eine Aufgabe
 * oder ein Spiel. Steuerung per Fernbedienung: Pfeile wechseln Minuten und
 * Art, OK startet oder pausiert, Zurück setzt neu (und führt im Stand zu /tv).
 * Am Ende ein leiser Ton in Messing-Stimmung; bei reduzierter Bewegung bleibt
 * alles still. Kein Scrollen, kein Neon, kein Blau.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "./tv-timer.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import {
  formatiereZeit,
  TIMER_ARTEN,
  TIMER_MINUTEN,
  TIMER_TON_GAIN,
  TIMER_TON_NOTEN,
  timerAndereArt,
  timerAnteil,
  timerNaechsteMinute,
  timerReset,
  timerRest,
  timerStart,
  timerTick,
  timerToggle,
  timerWaehleArt,
  timerWaehleMinute,
  type TimerState,
} from "@/lib/tv/timer";

const TON_KEY = "hb:audio:an";

/** Leiser Schlusston: zwei weiche Töne, nur wenn Ton nicht aus ist. */
function spieleTimerTon(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(TON_KEY) === "aus") return false;
  } catch {
    // Ohne Speicher bleibt der Ton aus Vorsicht an.
  }
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ??
    null;
  if (!AudioCtor) return false;
  try {
    const ctx = new AudioCtor();
    if (ctx.state === "suspended") void ctx.resume();
    const start = ctx.currentTime + 0.02;
    for (const note of TIMER_TON_NOTEN) {
      const at = start + note.at;
      const end = at + note.ms / 1000;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.freq, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(TIMER_TON_GAIN, at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(end + 0.04);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 1200);
    return true;
  } catch {
    return false;
  }
}

function ruhigeBewegung(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function TvTimer({ startLaeuft = false }: { startLaeuft?: boolean } = {}) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const [zustand, setZustand] = useState<TimerState>(() => {
    const start = timerStart("aufgabe", 10);
    return startLaeuft ? { ...start, phase: "running", restMs: 10 * 60_000, endsAt: Date.now() + 10 * 60_000 } : start;
  });
  const [jetzt, setJetzt] = useState(() => Date.now());
  const [ruhig, setRuhig] = useState(false);
  const zustandRef = useRef(zustand);
  zustandRef.current = zustand;
  const tonGespielt = useRef(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setRuhig(query.matches);
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);

  // Ruhiger Takt: die Restzeit kommt immer aus dem Endzeitpunkt.
  useEffect(() => {
    if (zustand.phase !== "running") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setJetzt(now);
      setZustand((prev) => timerTick(prev, now));
    }, 250);
    return () => window.clearInterval(id);
  }, [zustand.phase]);

  // Ton genau einmal, wenn die Zeit abläuft.
  useEffect(() => {
    if (zustand.phase === "done") {
      if (!tonGespielt.current) {
        tonGespielt.current = true;
        spieleTimerTon();
      }
    } else {
      tonGespielt.current = false;
    }
  }, [zustand.phase]);

  const startPause = useCallback(() => {
    const now = Date.now();
    setJetzt(now);
    setZustand((prev) => timerToggle(prev, now));
  }, []);

  const neu = useCallback(() => {
    setZustand((prev) => timerReset(prev));
  }, []);

  const zurueck = useCallback(() => {
    const current = zustandRef.current;
    if (current.phase !== "idle") {
      setZustand((prev) => timerReset(prev));
      return;
    }
    router.push("/tv");
  }, [router]);

  useEffect(() => {
    function taste(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        setZustand((prev) => timerNaechsteMinute(prev, key === "ArrowRight" ? 1 : -1));
        return;
      }
      if (key === "ArrowUp" || key === "ArrowDown") {
        event.preventDefault();
        setZustand((prev) => timerAndereArt(prev));
        return;
      }
      if (key === "Enter" || key === "OK" || key === "Select" || key === " " || key === "Spacebar") {
        event.preventDefault();
        event.stopPropagation();
        startPause();
        return;
      }
      if (key === "Escape" || key === "Backspace" || key === "GoBack" || key === "BrowserBack" || key === "XF86Back") {
        event.preventDefault();
        event.stopPropagation();
        zurueck();
      }
    }
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [startPause, zurueck]);

  const rest = timerRest(zustand, jetzt);
  const anzeige = formatiereZeit(rest);
  const anteil = timerAnteil(zustand, jetzt);
  const laeuft = zustand.phase === "running";
  const startLabel = s(
    zustand.phase === "running" ? "Pause" : zustand.phase === "paused" ? "Weiter" : zustand.phase === "done" ? "Nochmal" : "Start",
  );
  const balkenStyle = useMemo<React.CSSProperties>(
    () => ({ width: `${Math.round(anteil * 100)}%` }),
    [anteil],
  );

  return (
    <section
      className={`tvt${ruhig ? " is-ruhig" : ""}`}
      data-tv-timer
      data-tv-timer-state={zustand.phase}
      data-tv-timer-art={zustand.art}
      data-tv-timer-minutes={zustand.minutes}
      data-tv-timer-rest={anzeige}
      data-tv-timer-ruhig={ruhig ? "true" : "false"}
      aria-label={s("Timer")}
    >
      <header className="tvt__kopf">
        <h1 className="tvt__titel">{s("Timer")}</h1>
        <p className="tvt__art" data-tv-timer-artlabel>
          {s(zustand.art === "spiel" ? "Spiel" : "Aufgabe")}
        </p>
      </header>

      <div className="tvt__mitte">
        <time className="tvt__ziffern" data-tv-timer-anzeige aria-live="off" dateTime={`PT${Math.ceil(rest / 1000)}S`}>
          {anzeige}
        </time>
        <div className="tvt__linie" aria-hidden="true">
          <span className="tvt__linie-fuell" style={balkenStyle} />
        </div>
      </div>

      <div className="tvt__wahl">
        <div className="tvt__gruppe" role="group" aria-label={s("Art")}>
          {TIMER_ARTEN.map((art) => (
            <button
              key={art.id}
              type="button"
              className={zustand.art === art.id ? "tvt__wahlbtn is-selected" : "tvt__wahlbtn"}
              aria-pressed={zustand.art === art.id}
              data-tv-timer-artbtn={art.id}
              onClick={() => setZustand((prev) => timerWaehleArt(prev, art.id))}
            >
              {s(art.label)}
            </button>
          ))}
        </div>
        <div className="tvt__gruppe" role="group" aria-label={s("Minuten")}>
          {TIMER_MINUTEN.map((minute) => (
            <button
              key={minute}
              type="button"
              className={zustand.minutes === minute ? "tvt__wahlbtn is-selected" : "tvt__wahlbtn"}
              aria-pressed={zustand.minutes === minute}
              data-tv-timer-minbtn={minute}
              onClick={() => setZustand((prev) => timerWaehleMinute(prev, minute))}
            >
              {minute} {s("Min")}
            </button>
          ))}
        </div>
      </div>

      <footer className="tvt__leiste">
        <button type="button" className="tvt__knopf tvt__knopf--haupt" data-tv-timer-toggle onClick={startPause}>
          {startLabel}
        </button>
        <button type="button" className="tvt__knopf" data-tv-timer-reset onClick={neu}>
          {s("Neu")}
        </button>
        <button type="button" className="tvt__knopf" data-tv-timer-back onClick={zurueck}>
          {s("Zurück")}
        </button>
      </footer>
    </section>
  );
}
