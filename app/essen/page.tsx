import type { Metadata } from "next";
import Link from "next/link";
import HandyPage from "@/components/start/HandyPage";
import HandyKarten, { type HandyKarte } from "@/components/start/HandyKarten";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { addDays, diffDays, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { loadShelf } from "@/lib/wochenpack/shelf";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen · HausBoard" };

/** Die fünf Wege im Essen-Bereich: Wochenpack, Kisten (Boxen), Einkauf, Budget, Sammlung. */
const KARTEN: HandyKarte[] = [
  {
    slug: "wochenpack",
    titel: "Wochenpack",
    href: "/woche",
    art: "/art/keyart/start/essen/alltag.jpg",
  },
  {
    slug: "kisten",
    titel: "Kisten",
    href: "/essen/kisten",
    art: "/art/keyart/start/kisten-detail.jpg",
  },
  {
    slug: "einkauf",
    titel: "Einkauf",
    href: "/einkauf",
    art: "/art/keyart/start/essen/feierabend.jpg",
  },
  {
    slug: "budget",
    titel: "Budget",
    href: "/essen/budget",
    art: "/art/keyart/start/budget-detail.jpg",
  },
  {
    slug: "sammlung",
    titel: "Sammlung",
    href: "/essen/sammlung",
    art: "/art/keyart/start/essen/sammlung.jpg",
  },
];

/**
 * Essen am Handy im Aufbau der neuen Handy-Seiten: vollflächige Keyart,
 * Kopf mit Wortzeichen und Uhr, Datum in Messing, großer Titel, Strich,
 * Statussatz zum Wochenpack und ruhiges Feld mit der nächsten Kiste.
 * Darunter fünf Karten mit eigenem Keyart und Goldfokus, unten Zurück/Start.
 */
export default async function EssenPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const shelf = await loadShelf(weekKey);
  const daysToNextBox = Math.max(1, diffDays(day, addDays(startOfIsoWeek(day), 7)));
  const weekNumber = weekKey.split("-W")[1] ?? "";

  const status =
    shelf.weekCards.length > 0
      ? `In KW ${weekNumber} sind ${shelf.weekCards.length} ${shelf.weekCards.length === 1 ? "Gericht" : "Gerichte"} aufgedeckt.`
      : shelf.freeSlots === 0
        ? `In KW ${weekNumber} ist die Woche voll.`
        : `Für KW ${weekNumber} sind noch ${shelf.freeSlots} ${shelf.freeSlots === 1 ? "Zug" : "Züge"} offen.`;
  const feld =
    daysToNextBox === 1 ? "Nächste Kiste in 1 Tag" : `Nächste Kiste in ${daysToNextBox} Tagen`;
  const dateLabel = `${weekdayLong(day)}, ${shortDate(day)}`;

  return (
    <HandyPage
      seite="essen"
      ariaLabel="Essen"
      titel="Essen"
      dateLabel={dateLabel}
      status={status}
      feld={feld}
      bg="/art/keyart/start/essen.jpg"
      bgPosition="52% center"
    >
      <div className="hstart__stage">
        <HandyKarten karten={KARTEN} label="Essen" />
        <ul className="hpage__links" aria-label="Weitere Wege im Essen">
          <li>
            <Link className="hpage__link" href="/essen/bon" data-essen-bon>
              Bon und Kühlschrank
            </Link>
          </li>
        </ul>
      </div>
    </HandyPage>
  );
}
