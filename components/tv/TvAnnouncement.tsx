"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { acceptTvAnnouncementAction } from "@/lib/tv/announcementActions";
import {
  nextEveningAnnouncement,
  type TvAnnouncement,
} from "@/lib/tv/announcements";

interface EveningMemory {
  shown: string[];
  silent: boolean;
}

function storageKey(dayKey: string): string {
  return `hb-tv-announce:${dayKey}`;
}

function readMemory(dayKey: string): EveningMemory {
  try {
    const raw = window.localStorage.getItem(storageKey(dayKey));
    if (!raw) return { shown: [], silent: false };
    const parsed = JSON.parse(raw) as Partial<EveningMemory>;
    return {
      shown: Array.isArray(parsed.shown) ? parsed.shown.filter((id) => typeof id === "string") : [],
      silent: parsed.silent === true,
    };
  } catch {
    return { shown: [], silent: false };
  }
}

function writeMemory(dayKey: string, memory: EveningMemory): void {
  try {
    window.localStorage.setItem(storageKey(dayKey), JSON.stringify(memory));
  } catch {
    // Ohne Speicher gilt die Meldung nur für diese Seite – kein Fehler.
  }
}

/**
 * Deutsche Stimme, Lautstärke 0,6. Fehlt eine deutsche Stimme, bleibt es beim
 * Text – lieber leise als falsch.
 */
function speak(text: string, volume: number): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const german = synth
    .getVoices()
    .find((voice) => voice.lang.toLowerCase().startsWith("de"));
  if (!german) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.voice = german;
  utterance.volume = Math.min(1, Math.max(0, volume));
  utterance.rate = 0.94;
  utterance.pitch = 1;
  synth.cancel();
  synth.speak(utterance);
}

function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

/** Eine Meldung bleibt höchstens fünf Sekunden stehen. */
const SHOW_MS = 5000;
/** Nach „Danke“ noch kurz sichtbar. */
const THANKS_MS = 2200;
/** Pause, bevor die zweite Meldung des Abends kommt. */
const NEXT_MS = 10_000;

export default function TvAnnouncement({
  announcements,
  dayKey,
  volume,
}: {
  announcements: TvAnnouncement[];
  dayKey: string;
  volume: number;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState<TvAnnouncement | null>(null);
  const [thanks, setThanks] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [pending, startTransition] = useTransition();
  const memory = useRef<EveningMemory>({ shown: [], silent: false });
  const doRef = useRef<HTMLButtonElement | null>(null);
  const laterRef = useRef<HTMLButtonElement | null>(null);

  // Gedächtnis erst nach dem ersten Rendern lesen: serverseitig gibt es kein localStorage.
  useEffect(() => {
    memory.current = readMemory(dayKey);
    setReady(true);
  }, [dayKey]);

  const remember = useCallback(
    (id: string) => {
      if (!memory.current.shown.includes(id)) {
        memory.current = { ...memory.current, shown: [...memory.current.shown, id] };
        writeMemory(dayKey, memory.current);
      }
    },
    [dayKey],
  );

  useEffect(() => () => stopSpeaking(), []);

  // Nächste Meldung wählen, sobald der Streifen frei ist.
  useEffect(() => {
    if (!ready || current || cooldown) return;
    const next = nextEveningAnnouncement(
      announcements,
      memory.current.shown,
      memory.current.silent,
    );
    if (!next) return;
    setCurrent(next);
    setThanks(false);
    speak(next.text, volume);
  }, [ready, current, cooldown, announcements, volume]);

  // Fünf Sekunden, dann Ruhe. „Ich mach's“ und „Später“ schließen sofort.
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(
      () => {
        remember(current.id);
        stopSpeaking();
        setCurrent(null);
        setCooldown(true);
      },
      thanks ? THANKS_MS : SHOW_MS,
    );
    return () => clearTimeout(timer);
  }, [current, thanks, remember]);

  // Kurze Pause vor der zweiten Meldung.
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(false), NEXT_MS);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Erster Knopf hat den Fokus: Enter nimmt sie sofort, Pfeile wechseln.
  useEffect(() => {
    if (current && !thanks) doRef.current?.focus();
  }, [current, thanks]);

  // „Später“ gilt für den ganzen Abend, nicht nur für diese Meldung.
  const close = useCallback(() => {
    memory.current = { ...memory.current, silent: true };
    writeMemory(dayKey, memory.current);
    stopSpeaking();
    setCurrent(null);
    setCooldown(true);
    router.refresh();
  }, [dayKey, router]);

  const accept = useCallback(() => {
    if (!current || pending) return;
    const entry = current;
    startTransition(async () => {
      let ok = false;
      try {
        ok = await acceptTvAnnouncementAction(entry.id);
      } catch {
        ok = false;
      }
      remember(entry.id);
      if (ok) {
        setThanks(true);
        speak("Danke", volume);
        router.refresh();
        return;
      }
      stopSpeaking();
      setCurrent(null);
      setCooldown(true);
      router.refresh();
    });
  }, [current, pending, remember, router, volume]);

  // Pfeiltasten und Enter gehören dem Streifen, nicht der Etagen-Umschaltung.
  useEffect(() => {
    if (!current || thanks) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        const onLater = document.activeElement === laterRef.current;
        (onLater ? doRef : laterRef).current?.focus();
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        if (document.activeElement === laterRef.current) close();
        else accept();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [current, thanks, accept, close]);

  if (!current) return null;

  return (
    <section
      className={thanks ? "tv-announce tv-announce--thanks" : "tv-announce"}
      aria-live="polite"
      aria-label={thanks ? "Danke" : "Hinweis"}
      data-announcement-id={current.id}
    >
      <p className="tv-announce__text">{thanks ? "Danke." : current.text}</p>
      {thanks ? null : (
        <div className="tv-announce__actions">
          <button
            type="button"
            ref={doRef}
            className="tv-announce__button tv-announce__button--do"
            onClick={accept}
            disabled={pending}
          >
            {pending ? "Übernehme …" : "Ich mach's"}
          </button>
          <button
            type="button"
            ref={laterRef}
            className="tv-announce__button tv-announce__button--later"
            onClick={close}
          >
            Später
          </button>
        </div>
      )}
    </section>
  );
}
