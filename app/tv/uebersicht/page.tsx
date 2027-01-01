import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvUebersichtStart, { type TvKarte } from "@/components/tv/TvUebersichtStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { addDays, todayKey, weekKeyOf, weekdayIndex } from "@/lib/date";
import { runningRooms } from "@/lib/games/runtime";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { buildTvOffen } from "@/lib/haushalt/tvOffen";
import { buildWasteView, wastePickupsBetween } from "@/lib/haushalt/waste";
import { wasteReminderItems } from "@/lib/haushalt/wasteReminder";
import { loadChronik } from "@/lib/mythic/chronik";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { loadTalerWeek } from "@/lib/taler/store";
import { formatEuro } from "@/lib/taler/woche";
import { countPairedRemotes } from "@/lib/tv/remoteServer";
import { baueRemoteMenu } from "@/lib/tv/remoteMenu";
import { ladeKochrad } from "@/lib/tv/kochrad";
import { ladeWochenzielUebersicht } from "@/lib/haushalt/wochenziel";
import { prisma } from "@/lib/db";
import { getActiveWeekPack } from "@/lib/wochenpack/store";
import { loadZugView } from "@/lib/zug/server";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Nächste Müllabholung, wie sie die bisherige Übersicht schon zeigt. */
async function naechsteAbholung(dayKey: string): Promise<{ short: string; inDays: number } | null> {
  try {
    const waste = (await buildWasteView(
      await listWasteSchedules(),
      dayKey,
      await listWasteConfirmations(dayKey, dayKey),
      await listWasteExceptions(),
    )) as unknown as { next?: { short?: string; inDays?: number } | null };
    if (waste?.next?.short) return { short: waste.next.short, inDays: waste.next.inDays ?? 0 };
  } catch {
    // Ohne Müllplan bleibt die Karte ruhig.
  }
  return null;
}

function tageText(tage: number, s: (de: string, werte?: Record<string, string | number>) => string): string {
  if (tage <= 0) return s("heute");
  return s("in {n} {was}", { n: tage, was: tage === 1 ? s("Tag") : "days" });
}

export default async function TvUebersichtPage({
  searchParams,
}: {
  searchParams: Promise<{ ruhe?: string }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const { s } = await serverS();

  const params = await searchParams;
  const ruhe = params.ruhe === "1";
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const house = buildTvHouse(snapshot);
  const tvOffen = buildTvOffen(snapshot);
  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;
  const abholung = await naechsteAbholung(dayKey);
  const gekoppelt = (await countPairedRemotes()) > 0;

  // Echte Zustände der weiteren TV-Seiten – dieselben Quellen wie dort.
  const weekKey = weekKeyOf(dayKey);
  const sonntag = addDays(dayKey, 6 - weekdayIndex(dayKey));
  const sonntagText = `${sonntag.slice(8, 10)}.${sonntag.slice(5, 7)}.`;
  const [pack, zug, taler, chronik, wSchedules, wExceptions, wConfirmations] = await Promise.all([
    getActiveWeekPack(weekKey),
    loadZugView(dayKey),
    loadTalerWeek(dayKey),
    loadChronik(),
    listWasteSchedules(),
    listWasteExceptions(),
    listWasteConfirmations(addDays(dayKey, -1), addDays(dayKey, 8)),
  ]);
  const wPickups = wastePickupsBetween(
    wSchedules,
    addDays(dayKey, -1),
    addDays(dayKey, 8),
    dayKey,
    wConfirmations,
    wExceptions,
  );
  const gesehen = new Set<string>();
  const erinnerungItems = [
    ...wasteReminderItems(wPickups, addDays(dayKey, -1), snapshot.people, snapshot.pauses),
    ...wasteReminderItems(wPickups, dayKey, snapshot.people, snapshot.pauses),
  ].filter((item) => {
    const schluessel = `${item.pickup.kind}|${item.pickup.date}`;
    if (gesehen.has(schluessel)) return false;
    gesehen.add(schluessel);
    return true;
  });
  const erinnerungOffen = erinnerungItems.filter((item) => !item.done).length;
  const erinnerungText =
    erinnerungItems.length === 0 ? s("Nichts offen") : s("{n} offen", { n: erinnerungOffen });
  const packHidden = pack
    ? pack.cards.filter((card) => card.drawIndex >= pack.revealedCount).length
    : 0;
  const packText = !pack
    ? s("Kein Pack")
    : packHidden === 0
      ? s("Alle aufgedeckt")
      : s("{n} verdeckt", { n: packHidden });
  const zugText = zug.drawId !== null ? s("Lauf {n}", { n: zug.run }) : s("Kein Zug");
  const budgetText = formatEuro(taler.current.totalSpentCents);
  const chronikText =
    chronik.length === 0 ? s("Noch leer") : s("{n} {was}", { n: chronik.length, was: chronik.length === 1 ? s("1 Eintrag") : s("{n} Einträge") });

  // W6 P1: kurze Zustandstexte für Timer, Koch-Rad, Einkauf und Wochenziele.
  const [kochradGerichte, einkaufOffen, zielPersonen] = await Promise.all([
    ladeKochrad(dayKey).then((liste) => liste.length).catch(() => 0),
    prisma.shoppingItem.count({ where: { done: false, deletedAt: null } }).catch(() => 0),
    prisma.person
      .findMany({
        where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
        select: { id: true, name: true },
      })
      .then((people) => ladeWochenzielUebersicht(people, dayKey))
      .then((zeilen) => zeilen.length)
      .catch(() => 0),
  ]);
  const menu = baueRemoteMenu({ kochradGerichte, einkaufOffen, wochenziele: zielPersonen });
  const neuKarten: TvKarte[] = menu.map((ziel) => ({
    slug: ziel.id,
    titel: s(ziel.label),
    text: s(ziel.text),
    href: ziel.href,
    symbol: ziel.id,
  }));

  const offen = house.openCount;
  const status = running
    ? s("FamilieParty läuft · Runde {r} von {t}.", { r: running.round, t: running.totalRounds })
    : abholung
      ? s("Nächste Abholung: {was} {wann}.", { was: abholung.short, wann: tageText(abholung.inDays, s) })
      : s("Gerade läuft nichts.");
  const feld = offen === 0 ? s("Alles erledigt") : offen === 1 ? s("1 Aufgabe offen") : s("{n} Aufgaben offen", { n: offen });
  const offenText =
    tvOffen.ueberfaellig === 0 ? s("Nichts überfällig") : s("{n} überfällig", { n: tvOffen.ueberfaellig });

  const karten: TvKarte[] = [
    {
      slug: "fernbedienung",
      titel: s("Fernbedienung"),
      text: gekoppelt ? s("Gekoppelt") : s("Nicht gekoppelt"),
      href: "/tv/koppeln",
      art: "/art/keyart/start/tv/fernbedienung.jpg",
    },
    {
      slug: "familieparty",
      titel: "FamilieParty",
      text: running ? s("Runde läuft") : s("Startet am Handy"),
      href: "/tv/familieparty",
      art: "/art/keyart/start/tv/familieparty.jpg",
    },
    {
      slug: "raeume",
      titel: s("Räume"),
      text: offen === 0 ? s("Nichts offen") : offen === 1 ? s("1 offen") : s("{n} offen", { n: offen }),
      href: "/tv/haus",
      art: "/art/keyart/start/tv/raeume.jpg",
    },
    {
      slug: "ruhebildschirm",
      titel: s("Ruhebildschirm"),
      text: s("Nach 2 Minuten"),
      href: "/tv/uebersicht?ruhe=1",
      art: "/art/keyart/start/tv/ruhebildschirm.jpg",
    },
    {
      slug: "muell",
      titel: s("Müll"),
      text: abholung ? tageText(abholung.inDays, s) : s("Nichts geplant"),
      href: "/tv/muell",
      art: "/art/keyart/start/tv/muell.jpg",
    },
    {
      slug: "offen",
      titel: s("Offen"),
      text: offenText,
      href: "/tv/offen",
      symbol: "offen",
    },
    {
      slug: "sonntag",
      titel: s("Sonntag"),
      text: sonntagText,
      href: "/tv/sonntag",
      symbol: "sonntag",
    },
    {
      slug: "erinnerung",
      titel: s("Erinnerung"),
      text: erinnerungText,
      href: "/tv/erinnerung",
      symbol: "erinnerung",
    },
    {
      slug: "pack",
      titel: s("Pack"),
      text: packText,
      href: "/tv/pack",
      symbol: "pack",
    },
    {
      slug: "zug",
      titel: s("Zug"),
      text: zugText,
      href: "/tv/zug",
      symbol: "zug",
    },
    {
      slug: "budget",
      titel: s("Budget"),
      text: budgetText,
      href: "/tv/budget",
      symbol: "budget",
    },
    {
      slug: "chronik",
      titel: s("Chronik"),
      text: chronikText,
      href: "/tv/chronik",
      symbol: "chronik",
    },
    ...neuKarten,
  ];

  return (
    <>
      <TvPagePresence stage="uebersicht" title="TV" hint={s("Fernbedienung, FamilieParty und Räume")} />
      <TvUebersichtStart titel="TV" status={status} feld={feld} karten={karten} ruhe={ruhe} />
    </>
  );
}
