"use client";

import { Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveTaskAction,
  createAreaAction,
  createTaskAction,
  deleteTaskAction,
  updateAreaAction,
  updateTaskAction,
} from "@/lib/haushalt/taskActions";
import {
  FLOOR_OPTIONS,
  POINT_CHOICES,
  TASK_RHYTHM_OPTIONS,
  suggestPoints,
  type AreaFormValues,
  type TaskFormValues,
} from "@/lib/haushalt/taskInput";
import { formatDate } from "@/lib/date";
import { centsZuEingabe } from "@/lib/haushalt/ausgaben";
import { setzeAufgabeKostenAction } from "@/lib/haushalt/ausgabenActions";

export interface ManagerTask {
  id: string;
  areaId: string;
  areaName: string;
  title: string;
  details: string | null;
  points: number;
  scope: "SHARED" | "PRIVATE";
  rhythmType: string;
  dueOn: string | null;
  /** Nur bei „alle X Tage“: Abstand in Tagen. */
  everyDays?: number | null;
  ownerIds: string[];
  archived: boolean;
  /** Wer sie zuletzt gemacht hat und wann. */
  lastCompletedOn: string | null;
  lastCompletedByName: string | null;
  /** W6 P11: Kosten in Cent, freiwillig. */
  costCents?: number | null;
}

export interface ManagerArea {
  id: string;
  name: string;
  floor: string;
  type: "SHARED" | "PRIVATE";
  ownerIds: string[];
}

export interface ManagerPerson {
  id: string;
  name: string;
}

interface Props {
  areas: ManagerArea[];
  tasks: ManagerTask[];
  people: ManagerPerson[];
  viewer: { personId: string; role: "ADMIN" | "FAMILY" | "FRIEND" | "GUEST" | "TV" };
  /** In „Verwalten“: Räume haben einen eigenen Block, hier nur Aufgaben. */
  compactAreas?: boolean;
}

type Notice = { tone: "ok" | "bad"; text: string };

function emptyTask(areas: ManagerArea[]): TaskFormValues {
  return {
    areaId: areas[0]?.id ?? "",
    title: "",
    details: "",
    scope: areas[0]?.type === "PRIVATE" ? "PRIVATE" : "SHARED",
    rhythm: "weekly",
    points: "5",
    dueOn: "",
    ownerIds: [],
    everyDays: "",
  };
}

function emptyArea(): AreaFormValues {
  return { name: "", floor: "EG", type: "SHARED", ownerIds: [] };
}

/** Drei feste Stufen statt einer freien Zahl; der Vorschlag folgt dem Titel. */
function PointsField({
  value,
  title,
  details,
  onChange,
}: {
  value: string | number;
  title: string;
  details: string;
  onChange: (value: string) => void;
}) {
  const current = Number(value);
  const suggestion = suggestPoints(title, details);
  const suggestionLabel = POINT_CHOICES.find((choice) => choice.value === suggestion)?.label ?? "normal";
  return (
    <div className="manage__points">
      <span className="manage__label">Aufwand</span>
      <div className="manage__pointrow" role="group" aria-label="Aufwand">
        {POINT_CHOICES.map((choice) => (
          <button
            key={choice.value}
            type="button"
            className={`manage__point${current === choice.value ? " is-on" : ""}`}
            aria-pressed={current === choice.value}
            onClick={() => onChange(String(choice.value))}
          >
            <strong>{choice.value}</strong>
            <span>{choice.label}</span>
            <small>{choice.hint}</small>
          </button>
        ))}
      </div>
      <p className="manage__suggest">
        Vorschlag: {suggestion} · {suggestionLabel}
        {current !== suggestion ? (
          <button type="button" className="manage__suggestbtn" onClick={() => onChange(String(suggestion))}>
            Übernehmen
          </button>
        ) : null}
      </p>
    </div>
  );
}

export default function TaskManager({
  areas,
  tasks,
  people,
  viewer,
  compactAreas = false,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);

  const [taskOpen, setTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ManagerTask | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormValues>(() => emptyTask(areas));
  const [taskCost, setTaskCost] = useState("");

  const [areaOpen, setAreaOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<ManagerArea | null>(null);
  const [areaForm, setAreaForm] = useState<AreaFormValues>(() => emptyArea());

  const activeTasks = tasks.filter((task) => !task.archived);
  const archivedTasks = tasks.filter((task) => task.archived);
  const canChooseOthers = viewer.role === "ADMIN";

  const openNewTask = () => {
    setEditingTask(null);
    setTaskForm(emptyTask(areas));
    setTaskCost("");
    setTaskOpen(true);
  };

  const openEditTask = (task: ManagerTask) => {
    setEditingTask(task);
    setTaskCost(centsZuEingabe(task.costCents ?? null));
    setTaskForm({
      areaId: task.areaId,
      title: task.title,
      details: task.details ?? "",
      scope: task.scope,
      rhythm: task.rhythmType,
      points: String(task.points),
      dueOn: task.dueOn ?? "",
      ownerIds: task.ownerIds,
      everyDays: task.everyDays ? String(task.everyDays) : "",
    });
    setTaskOpen(true);
  };

  const chooseArea = (areaId: string) => {
    const area = areas.find((item) => item.id === areaId);
    setTaskForm((current) => ({
      ...current,
      areaId,
      scope: area?.type === "PRIVATE" ? "PRIVATE" : current.scope,
    }));
  };

  const saveTask = () => {
    startTransition(async () => {
      const result = editingTask
        ? await updateTaskAction(editingTask.id, taskForm)
        : await createTaskAction(taskForm);
      if (!result.ok) {
        setNotice({ tone: "bad", text: result.error });
        return;
      }
      // W6 P11: Kosten nur beim Bearbeiten speichern; leeres Feld löscht sie.
      if (editingTask) {
        const costData = new FormData();
        costData.set("taskId", editingTask.id);
        costData.set("betrag", taskCost);
        const costResult = await setzeAufgabeKostenAction(costData);
        if (!costResult.ok) {
          setNotice({ tone: "bad", text: costResult.error });
          router.refresh();
          return;
        }
      }
      setNotice({
        tone: "ok",
        text: editingTask ? "Aufgabe gespeichert." : "Aufgabe angelegt.",
      });
      setTaskOpen(false);
      setEditingTask(null);
      router.refresh();
    });
  };

  const toggleArchive = (task: ManagerTask) => {
    startTransition(async () => {
      const result = await archiveTaskAction(task.id, !task.archived);
      setNotice(
        result.ok
          ? {
              tone: "ok",
              text: task.archived ? "Aufgabe wieder aktiv." : "Aufgabe archiviert – der Verlauf bleibt.",
            }
          : { tone: "bad", text: result.error },
      );
      router.refresh();
    });
  };

  const removeTask = (task: ManagerTask) => {
    if (!window.confirm(`„${task.title}“ in den Papierkorb? 30 Tage zurückholbar.`)) return;
    startTransition(async () => {
      const result = await deleteTaskAction(task.id);
      setNotice(
        result.ok
          ? { tone: "ok", text: "Aufgabe im Papierkorb. 30 Tage zurückholbar." }
          : { tone: "bad", text: result.error },
      );
      router.refresh();
    });
  };

  const openNewArea = () => {
    setEditingArea(null);
    setAreaForm(emptyArea());
    setAreaOpen(true);
  };

  const openEditArea = (area: ManagerArea) => {
    setEditingArea(area);
    setAreaForm({
      name: area.name,
      floor: area.floor,
      type: area.type,
      ownerIds: area.ownerIds,
    });
    setAreaOpen(true);
  };

  const saveArea = () => {
    startTransition(async () => {
      const result = editingArea
        ? await updateAreaAction(editingArea.id, areaForm)
        : await createAreaAction(areaForm);
      if (!result.ok) {
        setNotice({ tone: "bad", text: result.error });
        return;
      }
      setNotice({ tone: "ok", text: editingArea ? "Bereich gespeichert." : "Bereich angelegt." });
      setAreaOpen(false);
      setEditingArea(null);
      router.refresh();
    });
  };

  const toggleOwner = (id: string) => {
    setTaskForm((current) => ({
      ...current,
      ownerIds: current.ownerIds.includes(id)
        ? current.ownerIds.filter((owner) => owner !== id)
        : [...current.ownerIds, id],
    }));
  };

  const toggleAreaOwner = (id: string) => {
    setAreaForm((current) => ({
      ...current,
      ownerIds: current.ownerIds.includes(id)
        ? current.ownerIds.filter((owner) => owner !== id)
        : [...current.ownerIds, id],
    }));
  };

  return (
    <Karte as="section" className="manage">
      {compactAreas ? null : <h2 className="panel__title"><Icon name="list" size={20} /> Aufgaben &amp; Bereiche</h2>}

      {notice ? (
        <div className={notice.tone === "ok" ? "admin__notice" : "admin__notice admin__notice--bad"}>
          <p className="admin__notice-text">{notice.text}</p>
          <SekundaerKnopf type="button"  onClick={() => setNotice(null)}>
            Schließen
          </SekundaerKnopf>
        </div>
      ) : null}

      <div className="manage__actions">
        <PrimaerKnopf type="button"  onClick={openNewTask} disabled={pending || areas.length === 0}>
          + Aufgabe
        </PrimaerKnopf>
        {compactAreas ? null : (
          <SekundaerKnopf type="button"  onClick={openNewArea} disabled={pending}>
            + Bereich
          </SekundaerKnopf>
        )}
      </div>

      {taskOpen ? (
        <form
          className="manage__form"
          onSubmit={(event) => {
            event.preventDefault();
            saveTask();
          }}
        >
          <h3 className="manage__form-title">
            {editingTask ? `Aufgabe bearbeiten: ${editingTask.title}` : "Neue Aufgabe"}
          </h3>

          {editingTask ? (
            <p className="manage__last">
              Zuletzt:{" "}
              {editingTask.lastCompletedOn
                ? `${editingTask.lastCompletedByName ?? "jemand"} · ${formatDate(editingTask.lastCompletedOn)}`
                : "noch nie erledigt"}
            </p>
          ) : null}

          <label className="manage__label" htmlFor="task-area">
            Bereich
          </label>
          <select
            id="task-area"
            className="admin__input"
            value={taskForm.areaId}
            onChange={(event) => chooseArea(event.target.value)}
          >
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name} · {area.type === "PRIVATE" ? "privat" : "gemeinsam"}
              </option>
            ))}
          </select>

          <label className="manage__label" htmlFor="task-title">
            Titel
          </label>
          <input
            id="task-title"
            className="admin__input"
            value={taskForm.title}
            onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
            maxLength={120}
            autoComplete="off"
          />

          <label className="manage__label" htmlFor="task-details">
            Notiz (optional)
          </label>
          <textarea
            id="task-details"
            className="admin__input manage__textarea"
            value={taskForm.details}
            onChange={(event) => setTaskForm({ ...taskForm, details: event.target.value })}
            maxLength={500}
            rows={2}
          />

          <div className="manage__row">
            <div>
              <label className="manage__label" htmlFor="task-rhythm">
                Rhythmus
              </label>
              <select
                id="task-rhythm"
                className="admin__input"
                value={taskForm.rhythm}
                onChange={(event) => setTaskForm({ ...taskForm, rhythm: event.target.value })}
              >
                {TASK_RHYTHM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {taskForm.rhythm === "once" ? (
              <div>
                <label className="manage__label" htmlFor="task-due">
                  Fällig am
                </label>
                <input
                  id="task-due"
                  type="date"
                  className="admin__input"
                  value={taskForm.dueOn}
                  onChange={(event) => setTaskForm({ ...taskForm, dueOn: event.target.value })}
                />
              </div>
            ) : null}

            {taskForm.rhythm === "every_x_days" ? (
              <div>
                <label className="manage__label" htmlFor="task-every-days">
                  Alle X Tage
                </label>
                <input
                  id="task-every-days"
                  type="number"
                  inputMode="numeric"
                  className="admin__input"
                  min={2}
                  max={60}
                  step={1}
                  value={taskForm.everyDays ?? ""}
                  placeholder="z. B. 3"
                  onChange={(event) => setTaskForm({ ...taskForm, everyDays: event.target.value })}
                />
              </div>
            ) : null}
          </div>

          <PointsField
            value={taskForm.points}
            title={taskForm.title}
            details={taskForm.details}
            onChange={(value) => setTaskForm({ ...taskForm, points: value })}
          />

          {editingTask ? (
            <div>
              <label className="manage__label" htmlFor="task-cost">
                Kosten in Euro (optional)
              </label>
              <input
                id="task-cost"
                className="admin__input"
                type="text"
                inputMode="decimal"
                placeholder="z. B. 12,50"
                value={taskCost}
                maxLength={9}
                autoComplete="off"
                onChange={(event) => setTaskCost(event.target.value)}
              />
              <p className="manage__hint">Leer lassen heißt: keine Kosten.</p>
            </div>
          ) : null}

          <div className="manage__row">
            <div>
              <label className="manage__label" htmlFor="task-scope">
                Sichtbarkeit
              </label>
              <select
                id="task-scope"
                className="admin__input"
                value={taskForm.scope}
                onChange={(event) => setTaskForm({ ...taskForm, scope: event.target.value })}
              >
                <option value="SHARED">Gemeinsam</option>
                <option value="PRIVATE">Privat</option>
              </select>
            </div>
          </div>

          {taskForm.scope === "PRIVATE" ? (
            <fieldset className="manage__owners">
              <legend className="manage__label">Gehört zu</legend>
              {people.map((person) => {
                const disabled = !canChooseOthers && person.id !== viewer.personId;
                return (
                  <label key={person.id} className="manage__check">
                    <input
                      type="checkbox"
                      checked={taskForm.ownerIds.includes(person.id)}
                      disabled={disabled}
                      onChange={() => toggleOwner(person.id)}
                    />
                    {person.name}
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          {taskForm.scope === "PRIVATE" && taskForm.rhythm === "daily" ? (
            <p className="manage__hint">Tägliche und private Aufgaben geben keine Punkte.</p>
          ) : null}

          <div className="manage__actions">
            <PrimaerKnopf type="submit"  disabled={pending}>
              {editingTask ? "Speichern" : "Anlegen"}
            </PrimaerKnopf>
            <SekundaerKnopf
              type="button"
              
              onClick={() => {
                setTaskOpen(false);
                setEditingTask(null);
              }}
            >
              Abbrechen
            </SekundaerKnopf>
          </div>
        </form>
      ) : null}

      {areaOpen ? (
        <form
          className="manage__form"
          onSubmit={(event) => {
            event.preventDefault();
            saveArea();
          }}
        >
          <h3 className="manage__form-title">
            {editingArea ? `Bereich bearbeiten: ${editingArea.name}` : "Neuer Bereich"}
          </h3>
          <label className="manage__label" htmlFor="area-name">
            Name
          </label>
          <input
            id="area-name"
            className="admin__input"
            value={areaForm.name}
            onChange={(event) => setAreaForm({ ...areaForm, name: event.target.value })}
            maxLength={60}
            autoComplete="off"
          />
          <div className="manage__row">
            <div>
              <label className="manage__label" htmlFor="area-floor">
                Stockwerk
              </label>
              <select
                id="area-floor"
                className="admin__input"
                value={areaForm.floor}
                onChange={(event) => setAreaForm({ ...areaForm, floor: event.target.value })}
              >
                {FLOOR_OPTIONS.map((floor) => (
                  <option key={floor.value} value={floor.value}>
                    {floor.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="manage__label" htmlFor="area-type">
                Sichtbarkeit
              </label>
              <select
                id="area-type"
                className="admin__input"
                value={areaForm.type}
                onChange={(event) => setAreaForm({ ...areaForm, type: event.target.value })}
              >
                <option value="SHARED">Gemeinsam</option>
                <option value="PRIVATE">Privat</option>
              </select>
            </div>
          </div>

          {areaForm.type === "PRIVATE" ? (
            <fieldset className="manage__owners">
              <legend className="manage__label">Gehört zu</legend>
              {people.map((person) => {
                const disabled = !canChooseOthers && person.id !== viewer.personId;
                return (
                  <label key={person.id} className="manage__check">
                    <input
                      type="checkbox"
                      checked={areaForm.ownerIds.includes(person.id)}
                      disabled={disabled}
                      onChange={() => toggleAreaOwner(person.id)}
                    />
                    {person.name}
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          <div className="manage__actions">
            <PrimaerKnopf type="submit"  disabled={pending}>
              {editingArea ? "Speichern" : "Anlegen"}
            </PrimaerKnopf>
            <SekundaerKnopf
              type="button"
              
              onClick={() => {
                setAreaOpen(false);
                setEditingArea(null);
              }}
            >
              Abbrechen
            </SekundaerKnopf>
          </div>
        </form>
      ) : null}

      {compactAreas ? null : (
      <div className="manage__areas">
        <h3 className="manage__subhead">Bereiche ({areas.length})</h3>
        <ul className="manage__area-list">
          {areas.map((area) => (
            <li key={area.id} className="manage__area">
              <span>
                {area.name}
                <span className="manage__muted">
                  {" "}
                  · {area.floor} · {area.type === "PRIVATE" ? "privat" : "gemeinsam"}
                </span>
              </span>
              <SekundaerKnopf type="button"  onClick={() => openEditArea(area)}>
                Bearbeiten
              </SekundaerKnopf>
            </li>
          ))}
        </ul>
      </div>
      )}

      <div className="manage__tasks">
        <h3 className="manage__subhead">Aufgaben ({activeTasks.length})</h3>
        {areas.map((area) => {
          const areaTasks = activeTasks.filter((task) => task.areaId === area.id);
          if (areaTasks.length === 0) return null;
          return (
            <details key={area.id} className="manage__group">
              <summary>
                {area.name} <span className="manage__muted">· {areaTasks.length}</span>
              </summary>
              <ul className="manage__task-list">
                {areaTasks.map((task) => (
                  <li key={task.id} className="manage__task">
                    <div className="manage__task-main">
                      <strong>{task.title}</strong>
                      <span className="manage__muted">
                        {task.rhythmType === "every_x_days" && task.everyDays
                          ? `Alle ${task.everyDays} Tage`
                          : (TASK_RHYTHM_OPTIONS.find((option) => option.value === task.rhythmType)
                              ?.label ?? task.rhythmType)}
                        {task.rhythmType === "once" && task.dueOn ? ` · ${task.dueOn}` : ""}
                        {task.scope === "PRIVATE" ? " · privat" : ""}
                        {task.points > 0 ? ` · ${task.points} Punkte` : ""}
                        {task.costCents ? ` · ${(task.costCents / 100).toFixed(2).replace(".", ",")} €` : ""}
                        {task.lastCompletedOn
                          ? ` · zuletzt ${task.lastCompletedByName ?? "jemand"} ${formatDate(task.lastCompletedOn)}`
                          : " · noch nie erledigt"}
                      </span>
                    </div>
                    <div className="manage__task-actions">
                      <SekundaerKnopf
                        type="button"
                        
                        onClick={() => openEditTask(task)}
                      >
                        Bearbeiten
                      </SekundaerKnopf>
                      <SekundaerKnopf
                        type="button"
                        
                        disabled={pending}
                        onClick={() => toggleArchive(task)}
                      >
                        Archivieren
                      </SekundaerKnopf>
                      <SekundaerKnopf
                        type="button"
                        
                        disabled={pending}
                        onClick={() => removeTask(task)}
                      >
                        Löschen
                      </SekundaerKnopf>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>

      {archivedTasks.length > 0 ? (
        <details className="manage__group manage__group--archived">
          <summary>Archiviert ({archivedTasks.length})</summary>
          <ul className="manage__task-list">
            {archivedTasks.map((task) => (
              <li key={task.id} className="manage__task">
                <div className="manage__task-main">
                  <strong>{task.title}</strong>
                  <span className="manage__muted">
                    {task.areaName} · {task.archived ? "archiviert" : ""}
                  </span>
                </div>
                <SekundaerKnopf
                  type="button"
                  
                  disabled={pending}
                  onClick={() => toggleArchive(task)}
                >
                  Wieder aktivieren
                </SekundaerKnopf>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Karte>
  );
}
