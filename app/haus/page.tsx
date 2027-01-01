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
import { serverS } from "@/lib/i18n/seite";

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
  const { s } = await serverS();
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
    titel: s(raum.titel),
    href: `/haus/${raum.areaId}`,
    art: raum.art,
  }));
  const offen = HAUS_RAEUME.reduce((summe, raum) => summe + offenFuer(raum.areaId), 0);
  const status =
    offen === 0
      ? s("In diesen Räumen sind keine Aufgaben offen.")
      : offen === 1
        ? s("In diesen Räumen ist 1 Aufgabe offen.")
        : s("In diesen Räumen sind {n} Aufgaben offen.", { n: offen });
  const feld = s("{n} Räume", { n: karten.length });
  const dateLabel = `${s(weekdayLong(dayKey))}, ${shortDate(dayKey)}`;

  return (
    <HandyPage
      seite="haus"
      ariaLabel={s("Haus")}
      titel={s("Haus")}
      dateLabel={dateLabel}
      status={status}
      feld={feld}
      bg="/art/keyart/start/haus-detail.jpg"
      bgPosition="62% center"
    >
      <div className="hstart__stage">
        <HandyKarten karten={karten} label={s("Räume")} />
        <ul className="hpage__links" aria-label={s("Weitere Wege im Haus")}>
          {WEITERE.map((weg) => (
            <li key={weg.href}>
              <Link className="hpage__link" href={weg.href}>
                {s(weg.label)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </HandyPage>
  );
}
