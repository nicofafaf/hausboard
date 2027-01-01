import type { Metadata } from "next";
import Link from "next/link";
import HandyPage from "@/components/start/HandyPage";
import HandyKarten, { type HandyKarte } from "@/components/start/HandyKarten";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { addDays, diffDays, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { serverS } from "@/lib/i18n/seite";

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
  const { s } = await serverS();
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const shelf = await loadShelf(weekKey);
  const daysToNextBox = Math.max(1, diffDays(day, addDays(startOfIsoWeek(day), 7)));
  const weekNumber = weekKey.split("-W")[1] ?? "";

  const status =
    shelf.weekCards.length > 0
      ? s("In KW {kw} sind {n} Gerichte aufgedeckt.", { kw: weekNumber, n: shelf.weekCards.length })
      : shelf.freeSlots === 0
        ? s("In KW {kw} ist die Woche voll.", { kw: weekNumber })
        : s("Für KW {kw} sind noch {n} Züge offen.", { kw: weekNumber, n: shelf.freeSlots });
  const feld =
    daysToNextBox === 1 ? s("Nächste Kiste in 1 Tag") : s("Nächste Kiste in {n} Tagen", { n: daysToNextBox });
  const dateLabel = `${s(weekdayLong(day))}, ${shortDate(day)}`;

  return (
    <HandyPage
      seite="essen"
      ariaLabel={s("Essen")}
      titel={s("Essen")}
      dateLabel={dateLabel}
      status={status}
      feld={feld}
      bg="/art/keyart/start/essen.jpg"
      bgPosition="52% center"
    >
      <div className="hstart__stage">
        <HandyKarten karten={KARTEN.map((karte) => ({ ...karte, titel: s(karte.titel) }))} label={s("Essen")} />
        <ul className="hpage__links" aria-label={s("Weitere Wege im Essen")}>
          <li>
            <Link className="hpage__link" href="/essen/bon" data-essen-bon>
              {s("Bon und Kühlschrank")}
            </Link>
          </li>
        </ul>
      </div>
    </HandyPage>
  );
}
