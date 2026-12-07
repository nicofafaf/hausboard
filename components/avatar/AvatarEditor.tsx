"use client";

import { useRef, useState } from "react";
import AvatarFigure from "./AvatarFigure";
import AvatarPortrait from "./AvatarPortrait";
import {
  describeAvatar,
  encodeAvatar,
  fieldById,
  randomAvatar,
  type Avatar,
  type AvatarFieldId,
} from "@/lib/avatar";

export interface AvatarEditorProps {
  initialAvatar: Avatar;
  steps: AvatarFieldId[];
  action: (formData: FormData) => Promise<void>;
  /** Wem die Figur gehört (Familie) – leer bei Gästen. */
  personId?: string;
  /** Raumcode für Gastfiguren – leer bei Familie. */
  code?: string;
  heading: string;
  note: string;
  backHref: string;
}

/**
 * Schritt für Schritt: eine Auswahl, große Kacheln, Vorschau immer oben.
 * Alle Kacheln sind echte Knöpfe – Tab und Pfeiltasten führen durch sie
 * hindurch, Enter und Leertaste wählen. Kein Formular, kein Absenden zwischendurch.
 */
export default function AvatarEditor({
  initialAvatar,
  steps,
  action,
  personId = "",
  code = "",
  heading,
  note,
  backHref,
}: AvatarEditorProps) {
  const [avatar, setAvatar] = useState<Avatar>(initialAvatar);
  const [step, setStep] = useState(0);
  const optionsRef = useRef<HTMLDivElement>(null);

  const current = steps[Math.min(step, steps.length - 1)];
  const field = fieldById(current);
  const isLast = step === steps.length - 1;
  const seed = encodeAvatar(avatar);
  const description = describeAvatar(avatar);

  function choose(value: number) {
    setAvatar((previous) => ({ ...previous, [current]: value }));
  }

  function go(delta: number) {
    setStep((previous) => Math.min(Math.max(previous + delta, 0), steps.length - 1));
  }

  /** Pfeiltasten wandern durch die Kacheln, ohne die Seite zu scrollen. */
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(
      optionsRef.current?.querySelectorAll<HTMLButtonElement>("button[data-option]") ?? [],
    );
    if (buttons.length === 0) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % buttons.length;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (index - 1 + buttons.length) % buttons.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = buttons.length - 1;
    buttons[next]?.focus();
  }

  return (
    <form action={action} className="figur-editor">
      <input type="hidden" name="seed" value={seed} />
      {personId ? <input type="hidden" name="person" value={personId} /> : null}
      {code ? <input type="hidden" name="code" value={code} /> : null}

      <header className="figur-editor__head">
        <div>
          <p className="eyebrow">Figur</p>
          <h1 className="hero__title">{heading}</h1>
          <p className="hero__meta">{note}</p>
        </div>
        <ol className="figur-dots" aria-label={`Schritt ${step + 1} von ${steps.length}`}>
          {steps.map((id, index) => (
            <li
              key={id}
              className={
                index === step ? "figur-dots__dot is-active" : index < step ? "figur-dots__dot is-done" : "figur-dots__dot"
              }
              aria-hidden="true"
            />
          ))}
        </ol>
      </header>

      <div className="figur-preview">
        <AvatarPortrait avatar={avatar} className="figur-preview__portrait" label={description} />
        <AvatarFigure avatar={avatar} className="figur-preview__figure" label={description} />
        <p className="figur-preview__label" aria-live="polite">
          {description}
        </p>
      </div>

      <section className="figur-step" aria-labelledby="figur-step-question">
        <p className="figur-step__count">
          Schritt {step + 1} von {steps.length} · {field.label}
        </p>
        <h2 className="figur-step__question" id="figur-step-question">
          {field.question}
        </h2>

        <div
          className="figur-options"
          role="group"
          aria-label={field.question}
          onKeyDown={onKeyDown}
          ref={optionsRef}
        >
          {field.options.map((option, index) => {
            const selected = avatar[current] === index;
            return (
              <button
                key={option.id}
                type="button"
                data-option=""
                className={selected ? "figur-option is-selected" : "figur-option"}
                aria-pressed={selected}
                onClick={() => choose(index)}
              >
                {option.color && option.color.startsWith("#") ? (
                  <span
                    className="figur-option__swatch"
                    style={{ background: option.color }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="figur-option__label">{option.label}</span>
                {selected ? <span className="figur-option__check" aria-hidden="true">✓</span> : null}
              </button>
            );
          })}
        </div>
      </section>

      <div className="figur-actions">
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => go(-1)}
          disabled={step === 0}
        >
          Zurück
        </button>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => setAvatar(randomAvatar())}
        >
          Zufall
        </button>
        {isLast ? (
          <button type="submit" className="btn btn--primary figur-actions__done">
            Fertig
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => go(1)}>
            Weiter
          </button>
        )}
      </div>

      <p className="figur-actions__back">
        <a href={backHref}>Ohne Änderung zurück</a>
      </p>
    </form>
  );
}
