"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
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
import type { EditorStep } from "@/lib/avatarEditor";
import {
  STYLE_FIELDS,
  assetsOf,
  avatarWithStyles,
  browsStyleFor,
  hairStyleFor,
  stylesForField,
  type CharacterStyles,
} from "@/lib/characters/assets";

/** Die 3D-Kachel für Körper braucht WebGL – im Zweifel bleibt der Rahmen. */
const StylePreview = dynamic(() => import("@/components/avatar3d/StylePreview"), {
  ssr: false,
  loading: () => <span className="figur-preview3d" aria-hidden="true" />,
});

export interface AvatarEditorProps {
  initialAvatar: Avatar;
  initialStyles: CharacterStyles;
  initialName?: string;
  steps: readonly EditorStep[];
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
 * Schritt für Schritt: eine Einstellung je Menü, große Kacheln, Vorschau oben.
 * Die Hauptvorschau ist das echte 3D-Modell; nur Hose und Schuhe zeigen die
 * 2D-Figur, weil es dafür kein GLB gibt – und sagen das auch.
 */
export default function AvatarEditor({
  initialAvatar,
  initialStyles,
  initialName = "",
  steps,
  action,
  personId = "",
  code = "",
  heading,
  note,
  backHref,
}: AvatarEditorProps) {
  const [avatar, setAvatar] = useState<Avatar>(initialAvatar);
  const [styles, setStyles] = useState<CharacterStyles>(() => {
    // Die 3D-Teile folgen beim Öffnen dem gespeicherten Seed. Alte, doppelt
    // gespeicherte Frisur-/Bart-/Brauenwerte können so nicht mehr von der
    // sichtbaren Auswahl abweichen.
    let next = initialStyles;
    for (const field of ["hair", "beard", "brows"] as const) {
      next = stylesForField(initialAvatar, next, field);
    }
    return next;
  });
  const [name, setName] = useState(initialName);
  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const current = steps[Math.min(step, steps.length - 1)] ?? steps[0];
  const isLast = step === steps.length - 1;
  const seed = encodeAvatar(avatar);
  const description = describeAvatar(avatar);
  const shownAvatar = avatarWithStyles(avatar, styles);

  function choose(field: AvatarFieldId, value: number) {
    const next = { ...avatar, [field]: value };
    setAvatar(next);
    setStyles((previous) => stylesForField(next, previous, field));
  }

  function chooseStyle(kind: "body" | "hair" | "beard" | "brows", id: string) {
    if (kind === "body") {
      setStyles((previous) => ({
        ...previous,
        body: id,
        hair: hairStyleFor(avatar, id),
      }));
      return;
    }
    setStyles((previous) => ({ ...previous, [kind]: id }));
  }

  function random() {
    const next = randomAvatar();
    setAvatar(next);
    setStyles((previous) => ({
      ...previous,
      hair: hairStyleFor(next, previous.body),
      beard: stylesForField(next, previous, "beard").beard,
      brows: browsStyleFor(next),
    }));
  }

  function go(delta: number) {
    setStep((previous) => Math.min(Math.max(previous + delta, 0), steps.length - 1));
  }

  /** Pfeiltasten wandern durch die Kacheln einer Gruppe, ohne zu scrollen. */
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-option]"),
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
        <ol className="figur-dots" aria-label={`Schritt ${step + 1} von ${steps.length}`}>
          {steps.map((entry, index) => (
            <li
              key={entry.id}
              className={
                index === step
                  ? "figur-dots__dot is-active"
                  : index < step
                    ? "figur-dots__dot is-done"
                    : "figur-dots__dot"
              }
              aria-hidden="true"
            />
          ))}
        </ol>
      </header>

      <div className="figur-preview">
        <div className="figur-preview__stage">
          {current.preview === "3d" ? (
            <Avatar3dStage
              className="figur-preview__3d"
              figures={[{ id: "editor", seed, styles }]}
              layout="row"
              label={`3D-Vorschau: ${description}`}
              fallback={
                <AvatarFigure
                  avatar={shownAvatar}
                  className="figur-preview__figure"
                  label={description}
                />
              }
            />
          ) : (
            <AvatarFigure
              avatar={shownAvatar}
              className="figur-preview__figure figur-preview__figure--2d"
              label={`2D-Vorschau: ${description}`}
            />
          )}
          {current.detail === "portrait" ? (
            <div className="figur-preview__detail">
              <AvatarPortrait
                avatar={shownAvatar}
                className="figur-preview__detail-portrait"
                label={`2D-Detail: ${description}`}
              />
              <span className="figur-preview__detail-tag" aria-hidden="true">
                2D-Detail
              </span>
            </div>
          ) : null}
        </div>
        <div className="figur-preview__copy">
          <p className="figur-preview__label" aria-live="polite">
            {description}
          </p>
          <p className="figur-preview__mode">
            {current.preview === "3d"
              ? "3D-Vorschau am TV-Modell"
              : "2D-Vorschau – für dieses Kleidungsstück gibt es kein 3D-Modell"}
          </p>
        </div>
      </div>

      <section className="figur-step" aria-labelledby="figur-step-question">
        <p className="figur-step__count">
          Schritt {step + 1} von {steps.length} · {current.label}
        </p>
        <h2 className="figur-step__question" id="figur-step-question">
          {current.question}
        </h2>
        {current.hint ? <p className="figur-step__hint">{current.hint}</p> : null}

        {current.groups.map((group, groupIndex) => {
          const groupLabel = group.label;
          return (
            <div className="figur-group" key={`${current.id}-${groupIndex}`}>
              {current.groups.length > 1 ? (
                <h3 className="figur-group__title">{groupLabel}</h3>
              ) : null}
              <div
                className={group.kind === "part" ? "figur-options figur-options--3d" : "figur-options"}
                role="group"
                aria-label={group.question}
                onKeyDown={onKeyDown}
              >
                {group.kind === "part"
                  ? assetsOf(group.part).map((asset) => {
                      const selected = styles[group.part] === asset.id;
                      const preview = { ...styles, [group.part]: asset.id } as CharacterStyles;
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          data-option=""
                          className={
                            selected
                              ? "figur-option figur-option--3d is-selected"
                              : "figur-option figur-option--3d"
                          }
                          aria-pressed={selected}
                          onClick={() => chooseStyle(group.part, asset.id)}
                        >
                          <StylePreview styles={preview} label={`${asset.label} in 3D`} />
                          <span className="figur-option__label">{asset.label}</span>
                          {selected ? (
                            <span className="figur-option__check" aria-hidden="true">
                              ✓
                            </span>
                          ) : null}
                        </button>
                      );
                    })
                  : fieldById(group.field).options.map((option, index) => {
                      const selected = avatar[group.field] === index;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          data-option=""
                          className={selected ? "figur-option is-selected" : "figur-option"}
                          aria-pressed={selected}
                          onClick={() => choose(group.field, index)}
                        >
                          {option.color && option.color.startsWith("#") ? (
                            <span
                              className="figur-option__swatch"
                              style={{ background: option.color }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <span className="figur-option__label">{option.label}</span>
                          {selected ? (
                            <span className="figur-option__check" aria-hidden="true">
                              ✓
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
              </div>
            </div>
          );
        })}

        {current.nameField ? (
          <label className="figur-name">
            <span className="figur-name__label">Name</span>
            <input
              className="input"
              type="text"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              required
              autoComplete="off"
              aria-describedby="figur-name-hint"
            />
            <span className="figur-name__hint" id="figur-name-hint">
              Höchstens 40 Zeichen.
            </span>
          </label>
        ) : null}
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
        <button type="button" className="btn btn--quiet" onClick={random}>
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
