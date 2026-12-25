import type { Metadata } from "next";
import Link from "next/link";
import HandyPage from "@/components/start/HandyPage";
import HandyKarten, { type HandyKarte } from "@/components/start/HandyKarten";
import { requirePerson } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { HAUS_RAEUME } from "@/lib/haushalt/hausRaeume";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { loadSnapshot } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Haus · HausBoard" };

/** Die weiteren Wege im Haus, die es schon gab: 3D, Personen, Verlauf. */
const WEITERE = [
  { label: "Haus 3D", href: "/haus/3d" },
  { label: "Personen", href: "/personen" },
  { label: "Verlauf", href: "/verlauf" },
];

/**
 * Haus am Handy im Aufbau der neuen Handy-Seiten: vollflächige Keyart,
 * Kopf mit Wortzeichen und Uhr, Datum in Messing, großer Titel, Strich,
 * Statussatz zu den offenen Aufgaben der Räume und ruhiges Feld mit der
 * Raumzahl. Darunter die fünf Räume als Karten mit eigenem Keyart und
 * Goldfokus, darunter leise die bisherigen Wege Haus 3D, Personen, Verlauf;
 * unten Zurück und Start.
 */
export default async function HousePage() {
  await requirePerson();

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const tasks = buildTaskViews(snapshot);

  const offenFuer = (areaId: string) =>
    tasks.filter(
      (task) =>
        task.areaId === areaId &&
        task.scope === "SHARED" &&
        !task.voluntary &&
        task.due &&
        !task.completedInPeriod,
    ).length;

  const karten: HandyKarte[] = HAUS_RAEUME.map((raum) => ({
    slug: raum.slug,
    titel: raum.titel,
    href: `/haus/${raum.areaId}`,
    art: raum.art,
  }));
  const offen = HAUS_RAEUME.reduce((summe, raum) => summe + offenFuer(raum.areaId), 0);
  const status =
    offen === 0
      ? "In diesen Räumen sind keine Aufgaben offen."
      : offen === 1
        ? "In diesen Räumen ist 1 Aufgabe offen."
        : `In diesen Räumen sind ${offen} Aufgaben offen.`;
  const feld = `${karten.length} Räume`;
  const dateLabel = `${weekdayLong(dayKey)}, ${shortDate(dayKey)}`;

  return (
    <HandyPage
      seite="haus"
      ariaLabel="Haus"
      titel="Haus"
      dateLabel={dateLabel}
      status={status}
      feld={feld}
      bg="/art/keyart/start/haus-detail.jpg"
      bgPosition="62% center"
    >
      <div className="hstart__stage">
        <HandyKarten karten={karten} label="Räume" />
        <ul className="hpage__links" aria-label="Weitere Wege im Haus">
          {WEITERE.map((weg) => (
            <li key={weg.href}>
              <Link className="hpage__link" href={weg.href}>
                {weg.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </HandyPage>
  );
}
