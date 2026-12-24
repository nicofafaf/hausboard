"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setSoundAction } from "@/lib/sound/actions";
import { armHausAudio, istTonAn, setzeTonAn, spieleHausTon } from "@/lib/audio/toene";

/**
 * Der Schalter „Ton“ unter Zugang: gilt für die eigene Person auf jedem
 * Gerät. Beim Einschalten hört man den Ton einmal, damit man weiß, wie er
 * klingt.
 */
export default function SoundSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  useEffect(() => {
    armHausAudio();
    setzeTonAn(initial);
    setOn(initial && istTonAn());
  }, [initial]);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const toggle = () => {
    const next = !on;
    setOn(next);
    setzeTonAn(next);
    if (next) {
      armHausAudio();
      spieleHausTon("aufgabe", { forceUnlock: true });
    }
    startTransition(async () => {
      await setSoundAction(next);
      router.refresh();
    });
  };

  return (
    <div className="vw__sound">
      <div>
        <p className="vw__soundtitle">Töne</p>
        <p className="vw__note">Kurze, leise Töne bei Aktionen. Gilt für dich auf jedem Gerät.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Töne"
        className={`vwswitch${on ? " is-on" : ""}`}
        onClick={toggle}
        disabled={pending}
      >
        <span className="vwswitch__knob" aria-hidden />
        <span className="vwswitch__text">{on ? "an" : "aus"}</span>
      </button>
    </div>
  );
}
