"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setSoundAction } from "@/lib/sound/actions";
import { armAudio, playTone } from "@/lib/sound/tones";

/**
 * Der Schalter „Ton“ unter Zugang: gilt für die eigene Person auf jedem
 * Gerät. Beim Einschalten hört man den Ton einmal, damit man weiß, wie er
 * klingt.
 */
export default function SoundSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const toggle = () => {
    const next = !on;
    setOn(next);
    if (next) {
      armAudio();
      playTone("done", true);
    }
    startTransition(async () => {
      await setSoundAction(next);
      router.refresh();
    });
  };

  return (
    <div className="vw__sound">
      <div>
        <p className="vw__soundtitle">Ton</p>
        <p className="vw__note">Kurzer Ton bei Aktionen. Gilt für dich auf jedem Gerät.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Ton"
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
