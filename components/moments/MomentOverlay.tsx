"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { BrandMark } from "@/components/brand/BrandMark";
import { Icon, Zahlenanzeige, type IconName } from "@/components/ui/hb";
import { playTone, type ToneName } from "@/lib/sound/tones";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import type { MomentData, MomentKind } from "@/lib/moments/moments";

const ICONS: Record<MomentKind, IconName> = {
  task: "check",
  payout: "coin",
  sunday: "sun",
  trophy: "trophy",
};

/**
 * Gemeinsamer Moment für Handy und TV (Runde 27, Welle Y).
 *
 * Ein Overlay für alle großen Momente: ruhiger Übergang, Messing-Aufleuchten,
 * hochzählende Zahl aus der Tokendauer, klarer Weg weiter. Auf TV wachsen
 * Schrift (≥ 28 px) und Ziel (≥ 56 px) über dieselben Klassen.
 */
export default function MomentOverlay({
  moment,
  open = true,
  onClose,
  sound = false,
  tone = "done",
  variant = "auto",
}: {
  moment: MomentData;
  open?: boolean;
  onClose: () => void;
  sound?: boolean;
  tone?: ToneName;
  variant?: "auto" | "phone" | "tv";
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeCb = useRef(onClose);
  // W9 P3: Tabulator bleibt im Moment.
  useFokusFalle(panelRef, open);
  closeCb.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (sound) {
      try {
        playTone(tone, true);
      } catch {
        // Ohne Audio bleibt der Moment ruhig sichtbar.
      }
    }
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeCb.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open, sound, tone, moment.kind]);

  if (!open || typeof document === "undefined") return null;

  const describedBy = moment.text ? "moment-text" : undefined;
  const tv = variant === "tv";

  return createPortal(
    <div
      className={`moment-overlay moment-overlay--${variant}`}
      data-moment-kind={moment.kind}
      data-moment-state={moment.empty ? "empty" : "value"}
      data-moment-open="true"
      data-moment-variant={tv ? "tv" : variant}
    >
      <span className="moment__backdrop" aria-hidden="true" />
      <section
        ref={panelRef}
        className="moment__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="moment-title"
        aria-describedby={describedBy}
      >
        <span className="moment__halo" aria-hidden="true" />
        <div className="moment__seal" aria-hidden="true">
          <Icon name={ICONS[moment.kind]} size={tv ? 84 : 52} variant="line" />
        </div>
        <p className="moment__kicker">
          <BrandMark size={tv ? 30 : 20} variant="brass" />
          {moment.kicker}
        </p>
        <h2 className="moment__title" id="moment-title">
          {moment.title}
        </h2>
        {!moment.empty && moment.value !== undefined ? (
          <div className="moment__number" data-moment-number="true">
            <Zahlenanzeige
              key={`${moment.kind}-${moment.value}`}
              value={moment.value}
              unit={moment.unit}
              size="section"
              animateKey={`${moment.kind}-${moment.value}`}
            />
          </div>
        ) : null}
        {moment.text ? (
          <p className="moment__text" id={describedBy}>
            {moment.text}
          </p>
        ) : null}
        {moment.rows && moment.rows.length > 0 ? (
          <dl className="moment__rows">
            {moment.rows.map((row) => (
              <div className="moment__row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <button
          ref={closeRef}
          type="button"
          className="moment__close"
          onClick={() => closeCb.current()}
          data-moment-close="true"
        >
          {moment.closeLabel}
        </button>
      </section>
    </div>,
    document.body,
  );
}
