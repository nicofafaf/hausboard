"use client";

import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useState, type ReactNode } from "react";
import TaskManager, { type ManagerPerson, type ManagerTask } from "@/components/admin/TaskManager";
import CountUp from "@/components/shell/CountUp";
import PersonSheet from "./PersonSheet";
import RoomSheet from "./RoomSheet";
import SoundSwitch from "./SoundSwitch";
import type { ManagePersonRow, ManageRoomRow } from "@/lib/verwalten/model";
import { accessSentence } from "@/lib/verwalten/model";

interface Props {
  people: ManagePersonRow[];
  rooms: ManageRoomRow[];
  tasks: ManagerTask[];
  taskPeople: ManagerPerson[];
  viewer: { personId: string; role: "ADMIN" };
  access: { name: string; hasCode: boolean }[];
  sound: boolean;
  /** Start-Tab, z. B. 4 für Müll über /verwalten?tab=muell. */
  initialTab?: number;
  /** Fertiger Müll-Verwaltungsblock aus dem Server. */
  muell?: ReactNode;
  muellCount?: number;
}

const BLOCKS = ["Personen", "Räume", "Aufgaben", "Zugang", "Müll"];

/**
 * Vier Bereiche als klare Tab-Leiste: ein Tipp zeigt genau einen Bereich,
 * der aktive Tab ist sichtbar. Kein seitliches Karussell, kein versteckter
 * Inhalt.
 */
export default function VerwaltenDeck({
  people,
  rooms,
  tasks,
  taskPeople,
  viewer,
  access,
  sound,
  initialTab = 0,
  muell = null,
  muellCount = 0,
}: Props) {
  const [tab, setTab] = useState(() =>
    Number.isInteger(initialTab) && initialTab >= 0 && initialTab < BLOCKS.length ? initialTab : 0,
  );
  const [personSheet, setPersonSheet] = useState<ManagePersonRow | "neu" | null>(null);
  const [roomSheet, setRoomSheet] = useState<ManageRoomRow | "neu" | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);

  const activeTasks = tasks.filter((task) => !task.archived).length;

  return (
    <div className="vw">
      <div className="vw__tabs vw__tabs--five" role="tablist" aria-label="Verwalten">
        {BLOCKS.map((label, dot) => (
          <button
            key={label}
            type="button"
            role="tab"
            id={`vw-tab-${dot}`}
            aria-selected={dot === tab}
            aria-controls={`vw-panel-${dot}`}
            className={dot === tab ? "vw__tab is-active" : "vw__tab"}
            onClick={() => setTab(dot)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="vw__track" role="tabpanel" id={`vw-panel-${tab}`} aria-labelledby={`vw-tab-${tab}`}>
        <section className="vw__block" aria-label="Personen" hidden={tab !== 0}>
          <header className="vw__head">
            <div>
              <h2 className="vw__title">Personen</h2>
              <p className="vw__count">{people.length} im Haushalt</p>
            </div>
            <PrimaerKnopf
              type="button"
              
              onClick={() => setPersonSheet("neu")}
            >
              Person
            </PrimaerKnopf>
          </header>
          <div className="vw__body">
            <ul className="vw__list">
              {people.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    className="vwrow"
                    onClick={() => setPersonSheet(person)}
                  >
                    <span className="vwrow__avatar" aria-hidden>
                      {person.photo ? (
                        <img src={person.photo} alt="" />
                      ) : (
                        person.name.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="vwrow__main">
                      <span className="vwrow__name">{person.name}</span>
                      <span className="vwrow__meta">
                        {person.role === "ADMIN"
                          ? "Admin"
                          : person.role === "FAMILY"
                            ? "Familie"
                            : person.role === "FRIEND"
                              ? "Freund"
                              : person.role}
                        {" · "}
                        <CountUp value={Math.round(person.points)} className="vwrow__points" /> /{" "}
                        {Math.round(person.expectation)} Punkte
                      </span>
                    </span>
                    <span className="vwrow__chev" aria-hidden>
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="vw__block" aria-label="Räume" hidden={tab !== 1}>
          <header className="vw__head">
            <div>
              <h2 className="vw__title">Räume</h2>
              <p className="vw__count">{rooms.length} Räume</p>
            </div>
            <PrimaerKnopf type="button"  onClick={() => setRoomSheet("neu")}>
              Raum
            </PrimaerKnopf>
          </header>
          <div className="vw__body">
            <ul className="vw__list">
              {rooms.map((room) => (
                <li key={room.id}>
                  <button
                    type="button"
                    className="vwrow vwrow--plain"
                    onClick={() => setRoomSheet(room)}
                  >
                    <span className="vwrow__main">
                      <span className="vwrow__name">{room.name}</span>
                      <span className="vwrow__meta">
                        {room.taskCount === 1 ? "1 Aufgabe" : `${room.taskCount} Aufgaben`}
                        {" · "}
                        {room.type === "PRIVATE" ? "privat" : "gemeinsam"}
                      </span>
                    </span>
                    <span className="vwrow__chev" aria-hidden>
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="vw__block" aria-label="Aufgaben" hidden={tab !== 2}>
          <header className="vw__head">
            <div>
              <h2 className="vw__title">Aufgaben</h2>
              <p className="vw__count">{activeTasks} Aufgaben</p>
            </div>
          </header>
          <div className="vw__body vw__body--manage">
            <TaskManager
              compactAreas
              areas={rooms.map((room) => ({
                id: room.id,
                name: room.name,
                floor: room.floor,
                type: room.type === "PRIVATE" ? "PRIVATE" : "SHARED",
                ownerIds: room.ownerIds,
              }))}
              tasks={tasks}
              people={taskPeople}
              viewer={viewer}
            />
          </div>
        </section>

        <section className="vw__block" aria-label="Zugang" hidden={tab !== 3}>
          <header className="vw__head">
            <div>
              <h2 className="vw__title">Zugang</h2>
              <p className="vw__count">
                {access.filter((person) => person.hasCode).length} mit Code
              </p>
            </div>
            <PrimaerKnopf
              type="button"
              
              aria-expanded={accessOpen}
              onClick={() => setAccessOpen((open) => !open)}
            >
              Code ändern
            </PrimaerKnopf>
          </header>
          <div className="vw__body">
            <p className="vw__sentence">{accessSentence(access)}</p>
            <p className="vw__note">Codes siehst du nirgends – auch du nicht.</p>
            <SoundSwitch initial={sound} />
            {accessOpen ? (
              <div className="vw__access">
                <p className="vw__note">
                  Den eigenen Code ändert jede Person selbst: Einstellungen <Icon name="chevron-right" size={16} /> Dein Code.
                  Codes werden hier nie angezeigt und nie geändert.
                </p>
                <SekundaerKnopf href="/einstellungen">Einstellungen</SekundaerKnopf>
              </div>
            ) : null}
          </div>
        </section>

        <section className="vw__block" aria-label="Müll" hidden={tab !== 4}>
          <header className="vw__head">
            <div>
              <h2 className="vw__title">Müll</h2>
              <p className="vw__count">
                {muellCount === 0
                  ? "noch keine Termine"
                  : muellCount === 1
                    ? "1 Termin gepflegt"
                    : `${muellCount} Termine gepflegt`}
              </p>
            </div>
          </header>
          <div className="vw__body">{muell}</div>
        </section>
      </div>

      {personSheet ? (
        <PersonSheet
          person={personSheet === "neu" ? null : personSheet}
          onClose={() => setPersonSheet(null)}
        />
      ) : null}
      {roomSheet ? (
        <RoomSheet
          room={roomSheet === "neu" ? null : roomSheet}
          onClose={() => setRoomSheet(null)}
        />
      ) : null}
    </div>
  );
}
