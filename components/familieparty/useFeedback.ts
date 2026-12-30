"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { klangPlan, type FeldKlang } from "@/lib/familieparty/klang";
import type { ZugSequenz } from "@/lib/familieparty/zug-sequenz";
import { klangBereit, klangStarten, klangStoppen, klangTestStarten, spieleKlang } from "./klang-spiel";

/**
 * Zwei Schalter, ein Ort: „Ton" und „Bewegung".
 *
 * Die Wahl liegt im Speicher des Geräts und gilt sofort. Ohne Wahl ist Ton
 * am Handy aus und am TV an; Bewegung folgt `prefers-reduced-motion`.
 */

export type FeedbackUmfang = "tv" | "pad";

export interface FeedbackPrefs {
  ton: boolean;
  bewegung: boolean;
}

const EREIGNIS = "fp-feedback";

function speicherKey(umfang: FeedbackUmfang): string {
  return `fp:feedback:${umfang}`;
}

function ruhigGewuenscht(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Startwerte ohne Gerätezugriff: identisch auf Server und im ersten Client-Bild. */
export function standardPrefs(umfang: FeedbackUmfang): FeedbackPrefs {
  return {
    // Paket 10: Der TV trägt den Klang, das Handy bleibt standardmäßig still.
    ton: umfang === "tv",
    bewegung: true,
  };
}

export function lesePrefs(umfang: FeedbackUmfang): FeedbackPrefs {
  const standard: FeedbackPrefs = {
    // Paket 10: Der TV trägt den Klang, das Handy bleibt standardmäßig still.
    ton: umfang === "tv",
    bewegung: !ruhigGewuenscht(),
  };
  if (typeof window === "undefined") return standard;
  try {
    const roh = window.localStorage.getItem(speicherKey(umfang));
    if (!roh) return standard;
    const gelesen = JSON.parse(roh) as Partial<FeedbackPrefs>;
    const ruhig = ruhigGewuenscht();
    return {
      ton: typeof gelesen.ton === "boolean" ? gelesen.ton : standard.ton,
      // Betriebssystem-Wunsch schlägt die alte Gerätewahl: keine Kamerafahrt.
      bewegung: ruhig ? false : typeof gelesen.bewegung === "boolean" ? gelesen.bewegung : standard.bewegung,
    };
  } catch {
    return standard;
  }
}

export function schreibePrefs(umfang: FeedbackUmfang, prefs: FeedbackPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(speicherKey(umfang), JSON.stringify(prefs));
  } catch {
    // Privater Modus: die Wahl gilt nur für diese Sitzung.
  }
  window.dispatchEvent(new CustomEvent(EREIGNIS, { detail: { umfang, prefs } }));
}

export function useFeedback(umfang: FeedbackUmfang): {
  prefs: FeedbackPrefs;
  bereit: boolean;
  setTon: (an: boolean) => void;
  setBewegung: (an: boolean) => void;
} {
  // Erster Client-Render wie das Server-HTML (ohne matchMedia/localStorage),
  // sonst weichen die Schalter-Texte bei reduzierter Bewegung vom SSR-Text ab
  // (React-Hydration-Fehler #418). Der Effekt unten liest die echten Werte.
  const [prefs, setPrefs] = useState<FeedbackPrefs>(() => standardPrefs(umfang));
  const [bereit, setBereit] = useState(false);

  // Prüfmodus für die Familie: `?klangtest=1` zeigt alle zwölf Klänge.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("klangtest") !== "1") return;
    klangTestStarten();
  }, []);

  useEffect(() => {
    setPrefs(lesePrefs(umfang));
    setBereit(klangBereit());
    const onEigen = (event: Event) => {
      const detail = (event as CustomEvent<{ umfang: FeedbackUmfang; prefs: FeedbackPrefs }>).detail;
      if (detail?.umfang === umfang) setPrefs(detail.prefs);
    };
    window.addEventListener(EREIGNIS, onEigen);
    return () => window.removeEventListener(EREIGNIS, onEigen);
  }, [umfang]);

  // Der Browser erlaubt Ton erst nach einer Geste. Der erste Klick oder Tastendruck
  // startet den Kontext, wenn Ton gewählt ist.
  useEffect(() => {
    if (!prefs.ton) return;
    const start = () => {
      klangStarten();
      setBereit(klangBereit());
    };
    start();
    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [prefs.ton]);

  const setTon = useCallback(
    (an: boolean) => {
      const next = { ...lesePrefs(umfang), ton: an };
      schreibePrefs(umfang, next);
      setPrefs(next);
      if (an) klangStarten();
      else klangStoppen();
      setBereit(klangBereit());
    },
    [umfang],
  );

  const setBewegung = useCallback(
    (an: boolean) => {
      // Bei `prefers-reduced-motion` bleibt Bewegung aus, auch per Klick.
      const next = { ...lesePrefs(umfang), bewegung: an && !ruhigGewuenscht() };
      schreibePrefs(umfang, next);
      setPrefs(next);
    },
    [umfang],
  );

  return { prefs, bereit, setTon, setBewegung };
}

/**
 * Spielt den Klangplan im Takt der Zug-Sequenz. Dieselbe Uhr wie Band und
 * Brett: die Zeit kommt aus `useZugLauf`, nicht aus einem eigenen Timer.
 *
 * Der Klang liest die Uhr je Frame (`msLive`). So bleibt jeder Einsatz genau,
 * ohne dass React für jedes Bild neu rechnen muss.
 */
export function useKlangTakt({
  an,
  seq,
  laeuft,
  feld,
  msLive,
}: {
  an: boolean;
  seq: ZugSequenz | null;
  laeuft: boolean;
  feld: FeldKlang | null;
  msLive: { current: number };
}): void {
  const plan = useMemo(() => (seq ? klangPlan({ seq, feld }) : []), [seq, feld]);
  const gespielt = useRef(0);
  const letzterZug = useRef<string | null>(null);

  useEffect(() => {
    if (seq?.key !== letzterZug.current) {
      letzterZug.current = seq?.key ?? null;
      gespielt.current = 0;
    }
  }, [seq?.key]);

  useEffect(() => {
    if (!an || !seq || !laeuft) return;
    let raf = 0;
    const tick = () => {
      const ms = msLive.current;
      while (gespielt.current < plan.length && plan[gespielt.current].bei <= ms) {
        const ereignis = plan[gespielt.current];
        gespielt.current += 1;
        spieleKlang(ereignis.art, ereignis.stufe);
      }
      if (ms < seq.dauerMs) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [an, laeuft, plan, seq, msLive]);
}

/** Vibration, wo der Browser sie erlaubt; sonst still. */
export function vibriere(muster: number | number[]): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(muster);
  } catch {
    // Kein Vibrationsmotor: kein Fehler.
  }
}

/**
 * Handy-Rückmeldung: Würfel beim eigenen Wurf, Ergebnis nach dem Zug und ein
 * kurzer Impuls, wenn man am Zug ist. Nur wenn Bewegung an ist.
 */
export function useVibration(
  fp: PublicFamiliePartyState | null | undefined,
  meId: string,
  an: boolean,
): { wurf: () => void; ergebnis: () => void } {
  const letzterMove = useRef<string | null>(null);
  const warDran = useRef(false);

  useEffect(() => {
    if (!fp || !an) return;
    const move = fp.lastMove;
    const moveKey = move ? `${move.playerId}:${move.from}:${move.path.join(".")}` : null;
    if (moveKey && moveKey !== letzterMove.current) {
      letzterMove.current = moveKey;
      if (move?.playerId === meId) vibriere([30, 40, 30]);
    }
    const dran = fp.turnId === meId;
    if (dran && !warDran.current) vibriere(22);
    warDran.current = dran;
  }, [fp, meId, an]);

  return {
    wurf: () => {
      if (an) vibriere(26);
    },
    ergebnis: () => {
      if (an) vibriere([18, 30, 18]);
    },
  };
}
