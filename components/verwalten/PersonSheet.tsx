"use client";

import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import CreatePersonForm from "@/components/people/CreatePersonForm";
import { CARD_ROLES, CARD_ROLE_LABEL } from "@/lib/verwalten/personCard";
import { deletePersonCardAction, savePersonCardAction } from "@/lib/verwalten/manageActions";
import type { ManagePersonRow } from "@/lib/verwalten/model";

/**
 * Das Blatt einer Person: Foto, Name, Rolle. Löschen steht unten und braucht
 * einen zweiten Tipp – nie direkt in der Liste.
 */
export default function PersonSheet({
  person,
  onClose,
}: {
  /** null = neue Person. */
  person: ManagePersonRow | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!person) return;
    const form = new FormData(event.currentTarget);
    form.set("personId", person.id);
    startTransition(async () => {
      const result = await savePersonCardAction(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      onClose();
    });
  };

  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const ziel = panel.querySelector<HTMLElement>("button, a[href], input, select, textarea") ?? panel;
    ziel.focus({ preventScroll: true });
  }, []);

  const remove = () => {
    if (!person) return;
    const form = new FormData();
    form.set("personId", person.id);
    form.set("bestaetigt", "ja");
    startTransition(async () => {
      const result = await deletePersonCardAction(form);
      if (!result.ok) {
        setError(result.error);
        setConfirming(false);
        return;
      }
      router.refresh();
      onClose();
    });
  };

  return createPortal(
    <div className="vwsheet" role="dialog" aria-modal="true" aria-label={person ? `${person.name} ändern` : "Person anlegen"}>
      <div ref={panelRef} className="vwsheet__panel" tabIndex={-1}>
        <div className="vwsheet__head">
          <h2 className="vwsheet__title">{person ? person.name : "Person anlegen"}</h2>
          <button type="button" className="vwsheet__close" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={24} />
          </button>
        </div>

        <div className="vwsheet__body">
          {person ? (
            <form className="vwsheet__form" onSubmit={save}>
              <label className="vwsheet__label" htmlFor="vw-photo">
                Foto
              </label>
              <div className="vwsheet__photo">
                <span className="vwsheet__avatar" aria-hidden>
                  {person.photo ? <img src={person.photo} alt="" /> : person.name.slice(0, 1).toUpperCase()}
                </span>
                <input
                  id="vw-photo"
                  className="vwsheet__file"
                  type="file"
                  name="photo"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                />
              </div>
              {person.photo ? (
                <label className="vwsheet__check">
                  <input type="checkbox" name="removePhoto" />
                  Foto entfernen
                </label>
              ) : null}

              <label className="vwsheet__label" htmlFor="vw-name">
                Name
              </label>
              <input
                id="vw-name"
                className="shop__input vwsheet__input"
                name="name"
                defaultValue={person.name}
                maxLength={40}
                autoComplete="off"
                required
              />

              <label className="vwsheet__label" htmlFor="vw-role">
                Rolle
              </label>
              <select
                id="vw-role"
                className="shop__input vwsheet__input"
                name="role"
                defaultValue={
                  (CARD_ROLES as readonly string[]).includes(person.role) ? person.role : "FRIEND"
                }
              >
                {CARD_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {CARD_ROLE_LABEL[role]}
                  </option>
                ))}
              </select>

              {error ? (
                <p className="vwsheet__error" role="alert">
                  {error}
                </p>
              ) : null}

              <PrimaerKnopf type="submit"  disabled={pending}>
                Speichern
              </PrimaerKnopf>
            </form>
          ) : (
            <div className="vwsheet__new">
              <CreatePersonForm />
            </div>
          )}

          {person ? (
            <div className="vwsheet__delete">
              {confirming ? (
                <div className="vwsheet__confirm">
                  <p className="vwsheet__note">
                    Wirklich löschen? Punkte und Verlauf bleiben stehen.
                  </p>
                  <SekundaerKnopf
                    type="button"
                    
                    onClick={remove}
                    disabled={pending}
                  >
                    Ja, löschen
                  </SekundaerKnopf>
                  <SekundaerKnopf
                    type="button"
                    
                    onClick={() => setConfirming(false)}
                    disabled={pending}
                  >
                    Abbrechen
                  </SekundaerKnopf>
                </div>
              ) : (
                <SekundaerKnopf
                  type="button"
                  
                  onClick={() => setConfirming(true)}
                  disabled={pending}
                >
                  Löschen
                </SekundaerKnopf>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
