"use client";

import { Icon, PrimaerKnopf } from "@/components/ui/hb";

import { useState } from "react";
import { saveWasteExceptionAction } from "@/lib/haushalt/wasteActions";
import {
  WASTE_EXCEPTION_MODES,
  WASTE_TYPES,
  type WasteExceptionMode,
  type WasteKind,
  type WasteScheduleView,
} from "@/lib/haushalt/waste";

/**
 * Einzelne Abholung verschieben oder ausfallen lassen. Der Rhythmus bleibt
 * unverändert – die Ausnahme gilt nur für diesen einen Tag.
 */
export default function WasteExceptionForm({ schedules }: { schedules: WasteScheduleView[] }) {
  const kinds = WASTE_TYPES.filter((type) =>
    schedules.some((schedule) => schedule.kind === type.kind),
  );
  const [kind, setKind] = useState<WasteKind>(schedules[0]?.kind ?? "rest");
  const [mode, setMode] = useState<WasteExceptionMode>("moved");

  return (
    <form action={saveWasteExceptionAction} className="waste-exception-form">
      <label className="shop__field" htmlFor="waste-exception-kind">
        <span>Müllart</span>
        <select
          id="waste-exception-kind"
          name="kind"
          className="shop__input"
          value={kind}
          onChange={(event) => setKind(event.target.value as WasteKind)}
        >
          {kinds.map((type) => (
            <option key={type.kind} value={type.kind}>
              {type.label}
            </option>
          ))}
        </select>
      </label>

      <label className="shop__field" htmlFor="waste-exception-date">
        <span>Ursprünglicher Abholtag</span>
        <input
          id="waste-exception-date"
          name="date"
          type="date"
          className="shop__input"
          required
        />
      </label>

      <label className="shop__field" htmlFor="waste-exception-mode">
        <span>Was gilt stattdessen?</span>
        <select
          id="waste-exception-mode"
          name="mode"
          className="shop__input"
          value={mode}
          onChange={(event) => setMode(event.target.value as WasteExceptionMode)}
        >
          {WASTE_EXCEPTION_MODES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {mode === "moved" ? (
        <label className="shop__field" htmlFor="waste-exception-moved">
          <span>Neuer Abholtag</span>
          <input
            id="waste-exception-moved"
            name="movedTo"
            type="date"
            className="shop__input"
            required
          />
        </label>
      ) : (
        <p className="waste-exception-form__hint">
          Der Termin verschwindet aus dem Plan. Der Rhythmus läuft unverändert weiter.
        </p>
      )}

      {mode === "moved" ? (
        <label className="waste-exception-form__check" htmlFor="waste-exception-following">
          <input id="waste-exception-following" type="checkbox" name="alsoFollowing" />
          <span>auch alle folgenden Termine um denselben Abstand verschieben</span>
        </label>
      ) : null}

      <PrimaerKnopf type="submit" className="waste-exception-form__submit">
        <Icon name="check" size={18} /> Ausnahme speichern
      </PrimaerKnopf>
    </form>
  );
}
