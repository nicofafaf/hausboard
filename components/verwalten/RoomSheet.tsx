"use client";

import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { createAreaAction, deleteAreaAction, updateAreaAction } from "@/lib/haushalt/taskActions";
import { FLOOR_OPTIONS, type AreaFormValues } from "@/lib/haushalt/taskInput";
import { roomDeleteBlocked, type ManageRoomRow } from "@/lib/verwalten/model";

/**
 * Das Blatt eines Raums: anlegen, umbenennen, löschen. Löschen geht nur, wenn
 * keine Aufgabe an dem Raum hängt – das Blatt sagt vorher warum.
 */
export default function RoomSheet({
  room,
  onClose,
}: {
  /** null = neuer Raum. */
  room: ManageRoomRow | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const blocked = room ? roomDeleteBlocked(room.taskCount) : "Ein neuer Raum hat noch keine Aufgaben.";

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values: AreaFormValues = {
      name: String(form.get("name") ?? ""),
      floor: String(form.get("floor") ?? "EG"),
      type: String(form.get("type") ?? "SHARED") === "PRIVATE" ? "PRIVATE" : "SHARED",
      ownerIds: room?.ownerIds ?? [],
    };
    startTransition(async () => {
      const result = room
        ? await updateAreaAction(room.id, values)
        : await createAreaAction(values);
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
    if (!room) return;
    startTransition(async () => {
      const result = await deleteAreaAction(room.id);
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
    <div className="vwsheet" role="dialog" aria-modal="true" aria-label={room ? `${room.name} ändern` : "Raum anlegen"}>
      <div ref={panelRef} className="vwsheet__panel" tabIndex={-1}>
        <div className="vwsheet__head">
          <h2 className="vwsheet__title">{room ? room.name : "Raum anlegen"}</h2>
          <button type="button" className="vwsheet__close" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={24} />
          </button>
        </div>

        <div className="vwsheet__body">
          <form className="vwsheet__form" onSubmit={save}>
            <label className="vwsheet__label" htmlFor="vw-room-name">
              Name
            </label>
            <input
              id="vw-room-name"
              className="shop__input vwsheet__input"
              name="name"
              defaultValue={room?.name ?? ""}
              maxLength={60}
              autoComplete="off"
              required
            />

            <label className="vwsheet__label" htmlFor="vw-room-floor">
              Stockwerk
            </label>
            <select
              id="vw-room-floor"
              className="shop__input vwsheet__input"
              name="floor"
              defaultValue={room?.floor ?? "EG"}
            >
              {FLOOR_OPTIONS.map((floor) => (
                <option key={floor.value} value={floor.value}>
                  {floor.label}
                </option>
              ))}
            </select>

            <label className="vwsheet__label" htmlFor="vw-room-type">
              Sichtbarkeit
            </label>
            <select
              id="vw-room-type"
              className="shop__input vwsheet__input"
              name="type"
              defaultValue={room?.type ?? "SHARED"}
              disabled={Boolean(room && room.taskCount > 0)}
            >
              <option value="SHARED">Gemeinsam</option>
              <option value="PRIVATE">Privat</option>
            </select>

            {error ? (
              <p className="vwsheet__error" role="alert">
                {error}
              </p>
            ) : null}

            <PrimaerKnopf type="submit"  disabled={pending}>
              {room ? "Speichern" : "Anlegen"}
            </PrimaerKnopf>
          </form>

          {room ? (
            <div className="vwsheet__delete">
              {blocked ? (
                <p className="vwsheet__note">{blocked}</p>
              ) : confirming ? (
                <div className="vwsheet__confirm">
                  <p className="vwsheet__note">Wirklich löschen? Der Raum ist leer.</p>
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
                  Raum löschen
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
