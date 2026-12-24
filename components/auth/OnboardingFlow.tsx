"use client";

import { useEffect, useState, useTransition } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { BrandLockup } from "@/components/brand";
import { Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { saveProfileAction, type ProfileSaveResult } from "@/lib/authActions";
import type { Avatar } from "@/lib/avatar";
import {
  ONBOARDING_STEPS,
  PROFILE_COLOR_OPTIONS,
  PROFILE_FACE_OPTIONS,
  applyProfileAvatar,
  nextOnboardingStep,
  previousOnboardingStep,
  validateProfileName,
} from "@/lib/onboarding/profile";
import "./auth.css";

/**
 * Erster Start: ein Bildschirm, ein Schritt. Name, Gesicht, Farbe – dann
 * führt „Fertig“ direkt in den Start. Der Server speichert Name und Figur.
 */
export default function OnboardingFlow({
  initialName,
  initialAvatar,
}: {
  initialName: string;
  initialAvatar: Avatar;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [face, setFace] = useState(initialAvatar.face);
  const [color, setColor] = useState(PROFILE_COLOR_OPTIONS[initialAvatar.shirt]?.id ?? "blau");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const current = ONBOARDING_STEPS[step];
  const preview = applyProfileAvatar(initialAvatar, face, color);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" && !pending && !success) {
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function advance() {
    if (step === 0) {
      const result = validateProfileName(name);
      if (!result.ok || !result.name) {
        setError(result.error ?? "Der Name fehlt. Gib einen Namen ein.");
        return;
      }
      setName(result.name);
      setError(null);
      setStep(nextOnboardingStep(step));
      return;
    }
    if (step === 1) {
      setError(null);
      setStep(nextOnboardingStep(step));
      return;
    }
    const nameResult = validateProfileName(name);
    if (!nameResult.ok) {
      setError(nameResult.error ?? "Der Name fehlt. Gib einen Namen ein.");
      setStep(0);
      return;
    }
    const form = new FormData();
    form.set("name", nameResult.name ?? name);
    form.set("face", String(face));
    form.set("color", color);
    startTransition(async () => {
      let result: ProfileSaveResult;
      try {
        result = await saveProfileAction(null, form);
      } catch {
        result = { ok: false, error: "Das Profil wurde nicht gespeichert. Versuche es erneut." };
      }
      if (result.ok) {
        setSuccess(true);
        window.location.assign(result.href);
      } else {
        setError(result.error);
      }
    });
  }

  function back() {
    if (pending || success) return;
    setError(null);
    setStep(previousOnboardingStep(step));
  }

  return (
    <Karte
      as="section"
      className="onboard__card"
      aria-labelledby="onboard-question"
      data-onboarding-step={current.id}
    >
      <header className="onboard__head">
        <p className="onboard__brand"><BrandLockup markSize={22} /></p>
        <p className="onboard__count">
          Schritt {step + 1} von {ONBOARDING_STEPS.length} · {current.label}
        </p>
      </header>
      <ol className="onboard__dots" aria-label="Fortschritt">
        {ONBOARDING_STEPS.map((entry, index) => (
          <li
            key={entry.id}
            className={index < step ? "is-done" : index === step ? "is-active" : undefined}
            aria-current={index === step ? "step" : undefined}
          >
            <span>{entry.label}</span>
          </li>
        ))}
      </ol>

      <div className="onboard__preview" aria-hidden="true">
        <AvatarPortrait avatar={preview} className="onboard__face" label="Deine Figur" />
      </div>

      <h1 className="onboard__question" id="onboard-question">{current.question}</h1>

      {step === 0 ? (
        <div className="onboard__step onboard__step--name">
          <label className="onboard__label" htmlFor="onboard-name">Dein Name</label>
          <input
            id="onboard-name"
            className="onboard__input"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            maxLength={40}
            autoComplete="off"
            enterKeyHint="next"
            autoFocus
          />
          <p className="onboard__hint">So erscheinst du am TV und in der Hausansicht.</p>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="onboard__step" role="group" aria-label="Gesicht wählen">
          {PROFILE_FACE_OPTIONS.map((option, index) => {
            const on = face === index;
            return (
              <button
                key={option.id}
                type="button"
                className={on ? "onboard__choice is-active" : "onboard__choice"}
                aria-pressed={on}
                data-face-id={option.id}
                onClick={() => setFace(index)}
              >
                <span className="onboard__choiceface">
                  <AvatarPortrait avatar={applyProfileAvatar(initialAvatar, index, color)} />
                </span>
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="onboard__colors" role="group" aria-label="Farbe wählen">
          {PROFILE_COLOR_OPTIONS.map((option) => {
            const on = color === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={on ? "onboard__color is-active" : "onboard__color"}
                aria-pressed={on}
                data-color-id={option.id}
                onClick={() => setColor(option.id)}
              >
                <span className="onboard__swatch" style={{ background: option.color }} aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <p className={error ? "onboard__message is-warn" : "onboard__message"} role="status" aria-live="polite">
        {error ?? (step === 2 ? "Passt so? Dann ist dein Profil fertig." : "Ein Schritt, dann weiter.")}
      </p>

      <div className="onboard__actions">
        {step > 0 ? (
          <SekundaerKnopf type="button" className="onboard__back" onClick={back} disabled={pending || success}>
            Zurück
          </SekundaerKnopf>
        ) : null}
        <PrimaerKnopf
          type="button"
          className="onboard__next"
          onClick={advance}
          disabled={pending || success}
        >
          {step === ONBOARDING_STEPS.length - 1
            ? pending
              ? "Wird gespeichert"
              : "Fertig"
            : "Weiter"}
        </PrimaerKnopf>
      </div>
      <div className="onboard__foot">
        <SekundaerKnopf href="/" className="onboard__exit">Später einrichten</SekundaerKnopf>
      </div>
      {success ? (
        <p className="onboard__success" role="status">Profil gespeichert. Dein Zuhause wartet.</p>
      ) : null}
    </Karte>
  );
}
