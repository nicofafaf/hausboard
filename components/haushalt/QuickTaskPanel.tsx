"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, Leiste, PrimaerKnopf, SekundaerKnopf, Symbolknopf } from "@/components/ui/hb";
import {
  createQuickTaskAction,
  deleteQuickTemplateAction,
} from "@/lib/haushalt/quickActions";
import {
  QUICK_RHYTHMS,
  type QuickArea,
  type QuickTemplate,
} from "@/lib/quickTask";
import "./quickTask.css";

export default function QuickTaskPanel({
  areas,
  recent,
  templates,
  returnTo,
}: {
  areas: QuickArea[];
  recent: QuickTemplate[];
  templates: QuickTemplate[];
  returnTo: string;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [areaId, setAreaId] = useState(areas[0]?.id ?? "");
  const [points, setPoints] = useState(5);
  const [rhythm, setRhythm] = useState("weekly");
  const [saveTemplate, setSaveTemplate] = useState(false);

  if (areas.length === 0) return null;

  const applyTemplate = (template: QuickTemplate) => {
    setTitle(template.title);
    setAreaId(template.areaId);
    setPoints(template.points);
    setRhythm(template.rhythm);
    setOpen(true);
  };

  return (
    <section className="quick" aria-label="Aufgabe schnell anlegen">
      <div className="quick__bar">
        <PrimaerKnopf
          type="button"
          className="quick__open"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <Icon name="plus" size={18} /> Aufgabe
        </PrimaerKnopf>
        <SekundaerKnopf href="/mein-verlauf" className="quick__history">
          <Icon name="book" size={18} /> Was ich gemacht habe
        </SekundaerKnopf>
      </div>

      {open ? (
        <div className="quick__box">
          {recent.length > 0 ? (
            <div className="quick__templates">
              <p className="quick__label">Zuletzt</p>
              <div className="quick__chips">
                {recent.map((template) => (
                  <SekundaerKnopf
                    key={template.key}
                    type="button"
                    className="quick__chip"
                    onClick={() => applyTemplate(template)}
                  >
                    {template.title}
                  </SekundaerKnopf>
                ))}
              </div>
            </div>
          ) : null}

          {templates.length > 0 ? (
            <div className="quick__templates">
              <p className="quick__label">Meine Vorlagen</p>
              <ul className="quick__saved">
                {templates.map((template) => (
                  <li key={template.key}>
                    <SekundaerKnopf
                      type="button"
                      className="quick__chip"
                      onClick={() => applyTemplate(template)}
                    >
                      {template.title}
                    </SekundaerKnopf>
                    <form action={deleteQuickTemplateAction}>
                      <input type="hidden" name="id" value={template.customId} />
                      <Symbolknopf
                        type="submit"
                        symbol="trash"
                        label={`Vorlage ${template.title} löschen`}
                        className="quick__delete"
                      />
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <form action={createQuickTaskAction} className="quick__form">
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="quick__field quick__field--wide">
              <span>Titel</span>
              <input
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                autoFocus
                required
                minLength={2}
                maxLength={120}
                placeholder="Was ist zu tun?"
              />
            </label>
            <label className="quick__field">
              <span>Raum</span>
              <select
                name="areaId"
                value={areaId}
                onChange={(event) => setAreaId(event.target.value)}
                required
              >
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="quick__field">
              <span>Punkte</span>
              <input
                type="number"
                name="points"
                min={0}
                max={100}
                step={1}
                value={points}
                onChange={(event) => setPoints(Number(event.target.value))}
                required
              />
            </label>
            <label className="quick__field quick__field--wide">
              <span>Wiederholung</span>
              <select
                name="rhythm"
                value={rhythm}
                onChange={(event) => setRhythm(event.target.value)}
              >
                {QUICK_RHYTHMS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="quick__save">
              <input
                type="checkbox"
                name="saveTemplate"
                checked={saveTemplate}
                onChange={(event) => setSaveTemplate(event.target.checked)}
              />
              <span>Als Vorlage speichern</span>
            </label>
            <div className="quick__actions">
              <SekundaerKnopf type="button" className="quick__cancel" onClick={() => setOpen(false)}>
                Abbrechen
              </SekundaerKnopf>
              <PrimaerKnopf type="submit" className="quick__submit">
                <Icon name="check" size={18} /> Anlegen
              </PrimaerKnopf>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
