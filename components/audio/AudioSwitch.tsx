"use client";

import { useHausAudio } from "@/lib/audio/useHausAudio";
import { leseSprache, spracheImBrowser, t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import { useEffect, useState } from "react";

/**
 * Der Schalter „Töne“ in den Einstellungen: ein echter Button mit
 * role=switch, mindestens 44 px hoch, per Tab, Enter und Leertaste bedienbar
 * und ohne Maus erreichbar. Die Wahl liegt in localStorage (`hb:audio:an`).
 */
export default function AudioSwitch({ className }: { className?: string }) {
  const { an, setAn } = useHausAudio();
  // W7 P2: Sprache aus dem eigenen Cookie (Vorgabe Deutsch).
  const [sprache, setSprache] = useState<Sprache>("de");
  useEffect(() => {
    try {
      setSprache(leseSprache(spracheImBrowser()));
    } catch {
      setSprache("de");
    }
  }, []);

  const toggle = () => {
    const next = !an;
    setAn(next);
    if (next) {
      // Hörprobe: erst die Geste entsperrt Audio, dann klingt der Ton.
      window.setTimeout(() => {
        const api = (window as unknown as { __hausAudio?: { spiele: (n: string, o?: { forceUnlock?: boolean }) => boolean } }).__hausAudio;
        api?.spiele("aufgabe", { forceUnlock: true });
      }, 30);
    }
  };

  return (
    <div className={["hb-ton", an ? "is-on" : "is-off", className].filter(Boolean).join(" ")}>
      <div className="hb-ton__text">
        <p className="hb-ton__title">{t(sprache, "ton.titel")}</p>
        <p className="hb-ton__hint">{t(sprache, "ton.hinweis")}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={an}
        aria-label={t(sprache, "ton.titel")}
        data-hb-ton-schalter="true"
        data-hb-ton-an={an ? "true" : "false"}
        className="hb-ton__switch"
        onClick={toggle}
      >
        <span className="hb-ton__knob" aria-hidden="true" />
        <span className="hb-ton__state">{an ? t(sprache, "ton.an") : t(sprache, "ton.aus")}</span>
      </button>
    </div>
  );
}
