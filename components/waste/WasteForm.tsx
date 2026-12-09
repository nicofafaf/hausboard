"use client";

import { useState } from "react";
import { saveWasteScheduleAction } from "@/lib/haushalt/wasteActions";
import {
  WASTE_RHYTHMS,
  WASTE_TYPES,
  isWasteKind,
  type WasteKind,
  type WasteRhythm,
  type WasteScheduleView,
} from "@/lib/haushalt/waste";

interface Props {
  schedules: WasteScheduleView[];
  initialKind?: string;
}

export default function WasteForm({ schedules, initialKind }: Props) {
  const initial = isWasteKind(initialKind)
    ? schedules.find((schedule) => schedule.kind === initialKind) ?? null
    : schedules[0] ?? null;
  const [kind, setKind] = useState<WasteKind>(
    initial?.kind ?? (isWasteKind(initialKind) ? initialKind : "rest"),
  );
  const [rhythm, setRhythm] = useState<WasteRhythm>(initial?.rhythm ?? "weekly");
  const [startOn, setStartOn] = useState(initial?.startOn ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const chooseKind = (nextKind: WasteKind) => {
    setKind(nextKind);
    const existing = schedules.find((schedule) => schedule.kind === nextKind) ?? null;
    setRhythm(existing?.rhythm ?? "weekly");
    setStartOn(existing?.startOn ?? "");
    setNote(existing?.note ?? "");
  };

  const editing = schedules.some((schedule) => schedule.kind === kind);

  return (
    <form action={saveWasteScheduleAction} className="waste-form">
      <label className="shop__field" htmlFor="waste-kind">
        <span>Müllart</span>
        <select
          id="waste-kind"
          name="kind"
          className="shop__input"
          value={kind}
          onChange={(event) => chooseKind(event.target.value as WasteKind)}
        >
          {WASTE_TYPES.map((type) => (
            <option key={type.kind} value={type.kind}>
              {type.label}
              {schedules.some((schedule) => schedule.kind === type.kind) ? " · gespeichert" : ""}
            </option>
          ))}
        </select>
      </label>

      <label className="shop__field" htmlFor="waste-rhythm">
        <span>Rhythmus</span>
        <select
          id="waste-rhythm"
          name="rhythm"
          className="shop__input"
          value={rhythm}
          onChange={(event) => setRhythm(event.target.value as WasteRhythm)}
        >
          {WASTE_RHYTHMS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="shop__field" htmlFor="waste-start">
        <span>{rhythm === "once" ? "Termin" : "Nächster Abholtag"}</span>
        <input
          id="waste-start"
          name="startOn"
          type="date"
          className="shop__input"
          value={startOn}
          onChange={(event) => setStartOn(event.target.value)}
          required
        />
      </label>

      <label className="shop__field waste-form__note" htmlFor="waste-note">
        <span>Notiz (optional)</span>
        <input
          id="waste-note"
          name="note"
          className="shop__input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="z. B. Tonne an die Straße"
          maxLength={120}
        />
      </label>

      <button type="submit" className="btn waste-form__submit">
        {editing ? "Termin aktualisieren" : "Termin speichern"}
      </button>
    </form>
  );
}
