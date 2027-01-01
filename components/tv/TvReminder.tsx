"use client";

/**
 * Erinnerungs-Abend am TV (/tv/erinnerung/abend): Tagesabschluss oder
 * Wochenstart im Keyart-Muster der Erinnerungs-Mutterseite. Oben links
 * HAUSBOARD mit Messing-Raute, oben rechts die Uhr, Datum in Messing,
 * Serifentitel, Messingstrich, ein Satz Status und ein ruhiges Feld. Unten
 * die Erinnerungen als Karten mit Goldfokus: Mülltermine (Restmüll,
 * Bioabfall, Schadstoffe) und die Aufgaben des Tages bzw. die drei Bereiche
 * des Wochenstarts. Die aktive Karte zeigt ihre Einzelheiten im ruhigen
 * Detailfeld darüber; die Müllkarte enthält weiter die echten Formulare
 * (Zusage je Person, Erledigt) mit den versteckten Feldern und TV-Schlüsseln.
 *
 * Pfeiltasten wechseln die Karte mit Umlauf, Tab/Enter/Leertaste bedienen die
 * Formulare, Zurück (Esc/Backspace) führt über TvBackMemory zurück. Nach 45
 * Sekunden oder bei einer Berührung außerhalb der Bedienfläche geht es ruhig
 * zurück zum Haus (/tv?ambient=1&erledigt=1). Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { DailyCloseView, WeekStartView } from "@/lib/haushalt/reminders";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvKeyart, { useTvKeyartBack } from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-abend-keyart.css";

export interface AbendWasteKarte {
  /** Datenkennung der Karte, z. B. "rest-2026-12-26". */
  slug: string;
  /** Kurzer Vorspann: "Morgen" oder "In 1 Woche". */
  lead: string;
  titel: string;
  /** Kurzer Zustand auf der Karte: "Offen", "Zugesagt" oder "Erledigt". */
  zustand: string;
}

interface Props {
  kind: "wochenstart" | "tagesabschluss";
  time: string;
  dateLabel: string;
  weekly: WeekStartView | null;
  daily: DailyCloseView | null;
  /** Server-Teil mit den Müllkarten und Formularen (alle Termine). */
  waste?: ReactNode;
  /** Leichte Kennungen der Müllkarten in derselben Reihenfolge wie im Server-Teil. */
  wasteKarten?: AbendWasteKarte[];
}

type Karte =
  | {
      art: "waste";
      slug: string;
      lead: string;
      titel: string;
      zustand: string;
      /** Reihenfolge im Server-Teil; -1 zeigt alle Termine (Rückfall ohne Kennungen). */
      index: number;
    }
  | {
      art: "daily";
      slug: string;
      lead: string;
      titel: string;
      zustand: string;
      groupIndex: number;
    }
  | {
      art: "daily-done";
      slug: string;
      lead: string;
      titel: string;
      zustand: string;
    }
  | {
      art: "week-aufgaben" | "week-offen" | "week-naechste";
      slug: string;
      lead: string;
      titel: string;
      zustand: string;
    };

/** Ruhiger TV-Bildschirm, kein Overlay. Nach kurzer Zeit zurück zum Haus. */
const RETURN_MS = 45 * 1000;
const BG = "/art/keyart/start/erinnerung-abend-detail.jpg";

function anzahlText(n: number, eins: string, mehr: string): string {
  return `${n} ${n === 1 ? eins : mehr}`;
}

export default function TvReminder({
  kind,
  time,
  dateLabel,
  weekly,
  daily,
  waste,
  wasteKarten = [],
}: Props) {
  const s = sFuer(useSprache());
  const anz = (n: number, eins: string, mehr: string) => anzahlText(n, s(eins), s(mehr));
  const router = useRouter();
  const zurueck = useTvKeyartBack();
  const [aktiv, setAktiv] = useState(0);
  const aktivRef = useRef(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  // ---------- Karten bauen: Mülltermine zuerst, dann Aufgaben -------------

  const karten: Karte[] = [];
  if (waste) {
    if (wasteKarten.length > 0) {
      wasteKarten.forEach((karte, index) => {
        karten.push({
          art: "waste",
          slug: karte.slug,
          lead: karte.lead,
          titel: karte.titel,
          zustand: karte.zustand,
          index,
        });
      });
    } else {
      karten.push({
        art: "waste",
        slug: "muell",
        lead: s("Müll"),
        titel: s("Erinnerung"),
        zustand: s("Offen"),
        index: -1,
      });
    }
  }

  if (kind === "tagesabschluss" && daily) {
    if (daily.total === 0) {
      karten.push({
        art: "daily-done",
        slug: "tag-erledigt",
        lead: s("Feierabend"),
        titel: s("Erledigt"),
        zustand: s("Alles erledigt"),
      });
    } else {
      daily.groups.forEach((group, index) => {
        karten.push({
          art: "daily",
          slug: `tag-${group.personId ?? "gemeinsam"}-${index}`,
          lead: s("Feierabend"),
          titel: group.name,
          zustand: anz(group.tasks.length, "Aufgabe", "Aufgaben"),
          groupIndex: index,
        });
      });
    }
  }

  if (kind === "wochenstart" && weekly) {
    karten.push({
      art: "week-aufgaben",
      slug: "woche-aufgaben",
      lead: s("Neue Woche"),
      titel: s("Aufgaben"),
      zustand: weekly.tasks.length === 0 ? s("Keine") : anz(weekly.tasks.length, "Aufgabe", "Aufgaben"),
    });
    const offen = weekly.rotationOpenCount + weekly.leftover.length;
    karten.push({
      art: "week-offen",
      slug: "woche-offen",
      lead: s("Woche"),
      titel: s("Offen"),
      zustand: offen === 0 ? s("Nichts") : s("{n} offen", { n: offen }),
    });
    karten.push({
      art: "week-naechste",
      slug: "woche-naechste",
      lead: s("Danach"),
      titel: s("Außerdem"),
      zustand: weekly.upcoming.length === 0 ? s("Nichts") : anz(weekly.upcoming.length, "Aufgabe", "Aufgaben"),
    });
  }

  const anzahl = karten.length;

  // ---------- Titel, Status und ruhiges Feld ------------------------------

  const titel = kind === "wochenstart" ? s("Wochenstart") : s("Tagesabschluss");
  const wasteAnzahl = waste ? Math.max(1, wasteKarten.length) : 0;
  const aufgabenAnzahl = kind === "tagesabschluss" ? (daily?.total ?? 0) : 0;

  let status: string;
  let feld: string;

  if (kind === "wochenstart" && weekly) {
    status = weekly.assigneeName
      ? s("Neue Woche: {x} ist dran.", { x: weekly.assigneeName })
      : s("Diese Woche ist niemand dran.");
    feld =
      wasteAnzahl > 0
        ? anz(wasteAnzahl, "Mülltermin", "Mülltermine")
        : anz(weekly.tasks.length, "Wochenaufgabe", "Wochenaufgaben");
  } else if (wasteAnzahl === 0 && aufgabenAnzahl === 0) {
    status = s("Heute steht nichts an.");
    feld = s("Nichts offen");
  } else {
    if (wasteAnzahl > 0 && aufgabenAnzahl > 0) {
      status = s("{a} und {b} offen.", { a: anz(wasteAnzahl, "Mülltermin", "Mülltermine"), b: anz(aufgabenAnzahl, "Aufgabe", "Aufgaben") });
    } else if (wasteAnzahl > 0) {
      status = s("{a} offen.", { a: anz(wasteAnzahl, "Mülltermin", "Mülltermine") });
    } else {
      status = s("{a} offen.", { a: anz(aufgabenAnzahl, "Aufgabe", "Aufgaben") });
    }
    const offenMuell = wasteKarten.filter((karte) => karte.zustand !== s("Erledigt")).length;
    const offen = (waste ? (wasteKarten.length > 0 ? offenMuell : wasteAnzahl) : 0) + aufgabenAnzahl;
    feld = offen === 0 ? s("Nichts offen") : s("{n} offen", { n: offen });
  }

  // ---------- Fokus und Tastatur ------------------------------------------

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (anzahl === 0) return;
      const n = ((index % anzahl) + anzahl) % anzahl;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [anzahl],
  );

  useEffect(() => {
    aktivRef.current = Math.min(Math.max(0, aktiv), Math.max(0, anzahl - 1));
  }, [aktiv, anzahl]);

  // Fokus zuerst auf der ersten Karte.
  useEffect(() => {
    if (anzahl > 0) refs.current[Math.min(aktivRef.current, anzahl - 1)]?.focus({ preventScroll: true });
  }, [anzahl]);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (anzahl === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    }
  }

  // Ohne Karten hält keine Karte den Fokus: Zurück muss trotzdem ankommen.
  // In der Capture-Phase am Fenster, damit der Rückweg Vorrang vor dem
  // allgemeinen TvKeys-Zurück (feste Bühne) hat und nicht doppelt auslöst.
  useEffect(() => {
    if (anzahl > 0) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        event.stopPropagation();
        zurueck();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [anzahl, zurueck]);

  // ---------- Auto-Rückweg: 45 s oder Berührung außerhalb der Bedienfläche --

  useEffect(() => {
    const back = () => router.replace("/tv?ambient=1&erledigt=1");
    const timer = window.setTimeout(back, RETURN_MS);
    const insideUi = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      return Boolean(el?.closest?.("[data-tv-abend-ui]"));
    };
    const onActivity = (event: Event) => {
      if (event.type === "keydown") {
        const key = (event as globalThis.KeyboardEvent).key;
        // Esc/Backspace gehören dem Rückweg über TvBackMemory, nicht dem Auto-Rückweg.
        if (key === "Escape" || key === "Backspace") return;
        // Karten und Formulare bedienen: keine Rückkehr auslösen.
        if (key === "Tab" || key === "Enter" || key === " " || key.startsWith("Arrow")) return;
        if (insideUi(event.target) || insideUi(document.activeElement)) return;
      } else if (insideUi(event.target)) {
        // Berührung in Karten oder Müllformularen ist Bedienung, kein „zurück“.
        return;
      }
      back();
    };
    window.addEventListener("keydown", onActivity);
    window.addEventListener("pointerdown", onActivity);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pointerdown", onActivity);
    };
  }, [router]);

  // ---------- Aktive Karte --------------------------------------------------

  const aktivKarte = anzahl > 0 ? karten[Math.min(Math.max(0, aktiv), anzahl - 1)] : null;

  function detail(karte: Karte | null): ReactNode {
    if (!karte) {
      return (
        <div className="tvab__block">
          <p className="tvab__leer">{s(TV_EMPTY.erinnerungLeer)}</p>
        </div>
      );
    }

    if (karte.art === "waste") {
      return <div className="tvab__waste">{waste}</div>;
    }

    if (karte.art === "daily-done") {
      return (
        <div className="tvab__block tvab__block--daily">
          <div className="tvab__headrow">
            <p className="tvab__kicker">
              {s("Feierabend")} · {dateLabel} · {time}
            </p>
            <h2 className="tvab__heading">
              {s("Was heute noch")} <span className="tvab__quiet">{s("dran ist.")}</span>
            </h2>
          </div>
          <p className="tvab__sub">{s("Nur der heutige Tag. Keine Punkte, keine Abzüge.")}</p>
          <p className="tvab__done">{s("Heute ist alles erledigt. Danke.")}</p>
        </div>
      );
    }

    if (karte.art === "daily" && daily) {
      const group = daily.groups[karte.groupIndex];
      if (!group) {
        return (
          <div className="tvab__block">
            <p className="tvab__leer">{s(TV_EMPTY.erinnerungLeer)}</p>
          </div>
        );
      }
      return (
        <div className="tvab__block tvab__block--daily">
          <div className="tvab__headrow">
            <p className="tvab__kicker">
              {s("Feierabend")} · {dateLabel} · {time}
            </p>
            <h2 className="tvab__heading">
              {s("Was heute noch")} <span className="tvab__quiet">{s("dran ist.")}</span>
            </h2>
          </div>
          <p className="tvab__sub">{s("Nur der heutige Tag. Keine Punkte, keine Abzüge.")}</p>
          <div className="tvab__groupline">
            <span className="tvab__groupname">{group.name}</span>
            <span className="tvab__groupcount">
              {anz(group.tasks.length, "Aufgabe", "Aufgaben")}
            </span>
          </div>
          <ul className="tvab__inline tvab__inline--daily" aria-label={s("Aufgaben {name}", { name: group.name })}>
            {group.tasks.map((task) => (
              <li key={task.id}>
                <span className="tvab__tasktitle">{task.title}</span>
                <span className="tvab__taskarea">{task.areaName}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (karte.art === "week-aufgaben" && weekly) {
      return (
        <div className="tvab__block">
          <div className="tvab__headrow">
            <p className="tvab__kicker">{s("Neue Woche")} · {weekly.nextWeekLabel}</p>
            <h2 className="tvab__heading">
              {weekly.assigneeName ? (
                <>
                  {weekly.assigneeName} <span className="tvab__quiet">{s("ist dran.")}</span>
                </>
              ) : (
                s("Diese Woche ist niemand dran.")
              )}
            </h2>
          </div>
          {weekly.assigneePaused ? (
            <p className="tvab__sub">
              {s("Als pausiert markiert – die Rotation überspringt diese Person.")}
            </p>
          ) : null}
          <p className="tvab__sub">
            {s("Wochenaufgaben der Rotation, ruhig verteilt. Keine Punkte, kein Vorwurf.")}
          </p>
          {weekly.tasks.length === 0 ? (
            <p className="tvab__quietline">
              {s("Keine Wochenaufgaben hinterlegt. Lege sie am Handy unter Verwalten an.")}
            </p>
          ) : (
            <ul className="tvab__inline" aria-label={s("Wochenaufgaben")}>
              {weekly.tasks.map((task) => (
                <li key={task.id}>
                  <span className="tvab__tasktitle">{task.title}</span>
                  <span className="tvab__taskarea">
                    {task.areaName}
                    {task.points > 0 ? s(" · {n} Punkte", { n: task.points }) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    if (karte.art === "week-offen" && weekly) {
      const offen = weekly.rotationOpenCount === 0 && weekly.leftover.length === 0;
      return (
        <div className="tvab__block">
          <div className="tvab__headrow">
            <p className="tvab__kicker">{s("Woche")} · {dateLabel}</p>
            <h2 className="tvab__heading">{s("Offen geblieben")}</h2>
          </div>
          {offen ? (
            <p className="tvab__sub">{s("Nichts offen – die Woche ist sauber abgeschlossen.")}</p>
          ) : (
            <>
              {weekly.rotationOpenCount > 0 ? (
                <p className="tvab__sub">
                  {s("{n} aus dieser Woche noch offen – kein Drama.", { n: anz(weekly.rotationOpenCount, "Wochenaufgabe", "Wochenaufgaben") })}
                </p>
              ) : null}
              {weekly.leftover.length > 0 ? (
                <ul className="tvab__inline" aria-label={s("Offen geblieben")}>
                  {weekly.leftover.slice(0, 3).map((task) => (
                    <li key={task.id}>
                      <span className="tvab__tasktitle">{task.title}</span>
                      <span className="tvab__taskarea">{task.areaName}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {weekly.leftover.length > 3 ? (
                <p className="tvab__sub">{s("und {n} weitere", { n: weekly.leftover.length - 3 })}</p>
              ) : null}
            </>
          )}
        </div>
      );
    }

    if (karte.art === "week-naechste" && weekly) {
      return (
        <div className="tvab__block">
          <div className="tvab__headrow">
            <p className="tvab__kicker">{s("Neue Woche")}</p>
            <h2 className="tvab__heading">{s("Nächste Woche außerdem")}</h2>
          </div>
          {weekly.upcoming.length === 0 ? (
            <p className="tvab__sub">
              {s("Keine Monats-, Halbjahres- oder Jahresaufgabe fällig. Trage neue Aufgaben am Handy ein.")}
            </p>
          ) : (
            <>
              <ul className="tvab__inline" aria-label={s("Nächste Woche außerdem")}>
                {weekly.upcoming.slice(0, 3).map((task) => (
                  <li key={task.id}>
                    <span className="tvab__tasktitle">{task.title}</span>
                    <span className="tvab__taskarea">
                      {task.rhythmLabel} · {task.dueLabel}
                    </span>
                  </li>
                ))}
              </ul>
              {weekly.upcoming.length > 3 ? (
                <p className="tvab__sub">und {weekly.upcoming.length - 3} weitere</p>
              ) : null}
            </>
          )}
        </div>
      );
    }

    return (
      <div className="tvab__block">
        <p className="tvab__leer">{s(TV_EMPTY.erinnerungLeer)}</p>
      </div>
    );
  }

  const wasteIndex = aktivKarte?.art === "waste" ? aktivKarte.index : null;

  return (
    <TvKeyart
      page="abend"
      titel={titel}
      status={status}
      feld={feld}
      bg={BG}
      aktiv={aktivKarte?.slug ?? ""}
      ariaLabel={`${s("Erinnerung am TV")}${dateLabel ? ` · ${dateLabel}` : ""}`}
      onKeyDown={beiTaste}
    >
      <div className="tvab" data-tv-abend-ui>
        {anzahl > 0 ? (
          <div className="tvab__cards" role="group" aria-label={s("Erinnerungen und Aufgaben")}>
            {karten.map((karte, index) => {
              const istAktiv = index === Math.min(Math.max(0, aktiv), anzahl - 1);
              return (
                <button
                  key={karte.slug}
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  type="button"
                  className={istAktiv ? "tvka-card tvab__card is-active" : "tvka-card tvab__card"}
                  data-tvka-card={karte.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-pressed={istAktiv}
                  tabIndex={istAktiv ? 0 : -1}
                  onClick={() => setzeAktiv(index, false)}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvab__lead">{karte.lead}</span>
                  <span className="tvab__name">{karte.titel}</span>
                  <span className="tvab__stand">{karte.zustand}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          className="tvab__detail"
          data-tv-abend-detail
          data-tv-waste={wasteIndex !== null ? "true" : undefined}
          data-waste-index={wasteIndex !== null ? (wasteIndex >= 0 ? String(wasteIndex) : "all") : undefined}
          aria-live="polite"
        >
          {detail(aktivKarte)}
        </div>
      </div>
    </TvKeyart>
  );
}
