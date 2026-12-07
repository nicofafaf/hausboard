"use client";

import dynamic from "next/dynamic";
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
import {
  CHARACTER_PARTS,
  STYLE_FIELDS,
  assetsOf,
  avatarWithStyles,
  partFor,
  type CharacterPartKind,
  type CharacterStyles,
} from "@/lib/characters/assets";

/** Die Vorschaukachel braucht WebGL – im Zweifel bleibt es beim leeren Rahmen. */
const StylePreview = dynamic(() => import("@/components/avatar3d/StylePreview"), {
  ssr: false,
  loading: () => <span className="figur-preview3d" aria-hidden="true" />,
});

type EditorStep = AvatarFieldId | CharacterPartKind;

const STYLE_STEPS = CHARACTER_PARTS.map((part) => part.kind);

function isPartKind(step: EditorStep): step is CharacterPartKind {
  return (STYLE_FIELDS as readonly string[]).includes(step);
}

export interface AvatarEditorProps {
  initialAvatar: Avatar;
  initialStyles: CharacterStyles;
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
 *
 * Am Ende kommen vier Schritte für die echten 3D-Teile: Körper, Frisur, Bart
 * und Augenbrauen. Jede Kachel rendert dort das jeweilige GLB selbst.
 */
export default function AvatarEditor({
  initialAvatar,
  initialStyles,
  steps,
  action,
  personId = "",
  code = "",
  heading,
  note,
  backHref,
}: AvatarEditorProps) {
  const [avatar, setAvatar] = useState<Avatar>(initialAvatar);
  const [styles, setStyles] = useState<CharacterStyles>(initialStyles);
  const [step, setStep] = useState(0);
  const optionsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const allSteps: EditorStep[] = [...steps, ...STYLE_STEPS];
  const current = allSteps[Math.min(step, allSteps.length - 1)];
  const styleKind = isPartKind(current) ? current : null;
  const field = styleKind ? null : fieldById(current as AvatarFieldId);
  const part = styleKind ? partFor(styleKind) : null;
  const isLast = step === allSteps.length - 1;
  const seed = encodeAvatar(avatar);
  const description = describeAvatar(avatar);
  const shownAvatar = avatarWithStyles(avatar, styles);

  function choose(value: number) {
    setAvatar((previous) => ({ ...previous, [current as AvatarFieldId]: value }));
  }

  function chooseStyle(kind: CharacterPartKind, id: string) {
    setStyles((previous) => ({ ...previous, [kind]: id }));
  }

  function go(delta: number) {
    setStep((previous) => Math.min(Math.max(previous + delta, 0), allSteps.length - 1));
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
    <form action={action} className="figur-editor" ref={formRef}>
      <input type="hidden" name="seed" value={seed} />
      {personId ? <input type="hidden" name="person" value={personId} /> : null}
      {code ? <input type="hidden" name="code" value={code} /> : null}
      {STYLE_FIELDS.map((styleField) => (
        <input key={styleField} type="hidden" name={styleField} value={styles[styleField]} />
      ))}

      <header className="figur-editor__head">
        <div>
          <p className="eyebrow">Figur</p>
          <h1 className="hero__title">{heading}</h1>
          <p className="hero__meta">{note}</p>
        </div>
        <ol className="figur-dots" aria-label={`Schritt ${step + 1} von ${allSteps.length}`}>
          {allSteps.map((id, index) => (
            <li
              key={`${id}-${index}`}
              className={
                index === step ? "figur-dots__dot is-active" : index < step ? "figur-dots__dot is-done" : "figur-dots__dot"
              }
              aria-hidden="true"
            />
          ))}
        </ol>
      </header>

      <div className="figur-preview">
        <AvatarPortrait avatar={shownAvatar} className="figur-preview__portrait" label={description} />
        <AvatarFigure avatar={shownAvatar} className="figur-preview__figure" label={description} />
        <p className="figur-preview__label" aria-live="polite">
          {description}
        </p>
      </div>

      <section className="figur-step" aria-labelledby="figur-step-question">
        <p className="figur-step__count">
          Schritt {step + 1} von {allSteps.length} · {styleKind ? part?.label : field?.label}
        </p>
        <h2 className="figur-step__question" id="figur-step-question">
          {styleKind ? part?.question : field?.question}
        </h2>
        {styleKind && part ? <p className="figur-step__hint">{part.hint}</p> : null}

        <div
          className={styleKind ? "figur-options figur-options--3d" : "figur-options"}
          role="group"
          aria-label={styleKind ? part?.question : field?.question}
          onKeyDown={onKeyDown}
          ref={optionsRef}
        >
          {styleKind
            ? assetsOf(styleKind).map((asset) => {
                const selected = styles[styleKind] === asset.id;
                const preview = { ...styles, [styleKind]: asset.id } as CharacterStyles;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    data-option=""
                    className={selected ? "figur-option figur-option--3d is-selected" : "figur-option figur-option--3d"}
                    aria-pressed={selected}
                    onClick={() => chooseStyle(styleKind, asset.id)}
                  >
                    <StylePreview styles={preview} label={`${asset.label} in 3D`} />
                    <span className="figur-option__label">{asset.label}</span>
                    {selected ? <span className="figur-option__check" aria-hidden="true">✓</span> : null}
                  </button>
                );
              })
            : field?.options.map((option, index) => {
                const selected = avatar[current as AvatarFieldId] === index;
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
        {/*
          Ein einziger Knopf für Weiter und Fertig: beim Wechsel auf den letzten
          Schritt entsteht so kein Absende-Knopf unter dem laufenden Klick.
        */}
        <button
          type="button"
          className={isLast ? "btn btn--primary figur-actions__done" : "btn btn--primary"}
          onClick={() => {
            if (isLast) formRef.current?.requestSubmit();
            else go(1);
          }}
        >
          {isLast ? "Fertig" : "Weiter"}
        </button>
      </div>

      <p className="figur-actions__back">
        <a href={backHref}>Ohne Änderung zurück</a>
      </p>
    </form>
  );
}
