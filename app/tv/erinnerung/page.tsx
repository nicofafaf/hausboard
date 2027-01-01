import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvErinnerungStart, { type ErinnerungArt, type ErinnerungKarte } from "@/components/tv/TvErinnerungStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { addDays, diffDays, todayKey } from "@/lib/date";
import { wastePickupsBetween } from "@/lib/haushalt/waste";
import { wasteReminderItems, type WasteReminderItem } from "@/lib/haushalt/wasteReminder";
import { serverS } from "@/lib/i18n/seite";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Erinnerung · TV · HausBoard" };


function labelsText(items: WasteReminderItem[]): string {
  const labels: string[] = [];
  for (const item of items) {
    if (!labels.includes(item.pickup.label)) labels.push(item.pickup.label);
  }
  return labels.join(" + ");
}

/**
 * Erinnerung am TV: eigenes Keyart, Kopf wie der Start, Status zu heute und
 * morgen, die offenen Erinnerungen als Karten. Grundlage sind die vorhandenen
 * Müll-Erinnerungen (wasteReminderItems) für Termine heute, morgen und in
 * einer Woche; die Daten kommen aus Müllplan und Bestätigungen. Das
 * Abend-Ritual mit den Knöpfen bleibt unter `/tv/erinnerung/abend`.
 */
export default async function TvErinnerungPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const dayKey = todayKey();
  const { s } = await serverS();
  const LEER = s("Heute und morgen steht nichts an.");
  const snapshot = await loadSnapshot(dayKey);
  const [schedules, exceptions, confirmations] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    listWasteConfirmations(addDays(dayKey, -1), addDays(dayKey, 8)),
  ]);
  const pickups = wastePickupsBetween(
    schedules,
    addDays(dayKey, -1),
    addDays(dayKey, 8),
    dayKey,
    confirmations,
    exceptions,
  );
  // Heute fällige Termine (Erinnerungsabend war gestern) und die Erinnerungen
  // für morgen bzw. in einer Woche (Schadstoffe), ohne Dopplung.
  const heute = wasteReminderItems(pickups, addDays(dayKey, -1), snapshot.people, snapshot.pauses);
  const morgen = wasteReminderItems(pickups, dayKey, snapshot.people, snapshot.pauses);
  const gesehen = new Set<string>();
  const items = [...heute, ...morgen]
    .filter((item) => {
      const schluessel = `${item.pickup.kind}|${item.pickup.date}`;
      if (gesehen.has(schluessel)) return false;
      gesehen.add(schluessel);
      return true;
    })
    .sort(
      (a, b) =>
        a.pickup.date.localeCompare(b.pickup.date) ||
        a.pickup.label.localeCompare(b.pickup.label, "de"),
    );

  function wann(item: WasteReminderItem): string {
    const days = diffDays(dayKey, item.pickup.date);
    if (days <= 0) return s("Heute");
    if (days === 1) return s("Morgen");
    if (item.hazardous && days === 7) return s("In einer Woche");
    return s("In {n} Tagen", { n: days });
  }

  function zustand(item: WasteReminderItem): string {
    const zeit = wann(item);
    if (item.done) {
      const wer = item.pickup.confirmation?.putOutByName;
      return wer ? `${zeit} · ${s("Erledigt – {x}", { x: wer })}` : `${zeit} · ${s("Erledigt")}`;
    }
    const tun = item.hazardous ? s("bringt hin") : s("stellt raus");
    const zusage = item.claimedByName
      ? `${item.claimedByName} ${tun}`
      : item.suggestedName
        ? s("laut Rotation: {x}", { x: item.suggestedName })
        : null;
    return zusage ? `${zeit} · ${s("Offen")} · ${zusage}` : `${zeit} · ${s("Offen")}`;
  }

  const karten: ErinnerungKarte[] = items.map((item) => ({
    slug: `${item.pickup.kind}-${item.pickup.date}`,
    titel: item.pickup.label,
    zustand: zustand(item),
    href: "/tv/erinnerung/abend",
    symbol: item.pickup.kind as ErinnerungArt,
  }));

  // Der Satz nennt, was heute oder morgen ansteht – und was später folgt.
  const heuteItems = items.filter((item) => diffDays(dayKey, item.pickup.date) <= 0);
  const morgenItems = items.filter((item) => diffDays(dayKey, item.pickup.date) === 1);
  const spaeterItems = items.filter((item) => diffDays(dayKey, item.pickup.date) > 1);
  const teile: string[] = [];
  if (heuteItems.length > 0) teile.push(s("Heute: {x}", { x: labelsText(heuteItems) }));
  if (morgenItems.length > 0) teile.push(s("Morgen: {x}", { x: labelsText(morgenItems) }));
  if (spaeterItems.length > 0) {
    const tag = spaeterItems.some((item) => wann(item) === s("In einer Woche"))
      ? s("In einer Woche")
      : s("In {n} Tagen", { n: diffDays(dayKey, spaeterItems[0].pickup.date) });
    teile.push(s("{tag}: {x}", { tag, x: labelsText(spaeterItems) }));
  }
  const status = teile.length > 0 ? `${teile.join(" · ")}.` : LEER;

  // Das ruhige Feld zeigt die wichtigste Zahl: die offenen Erinnerungen.
  const offen = items.filter((item) => !item.done).length;
  const feld = items.length === 0 ? s("Nichts offen") : s("{n} offen", { n: offen });

  return (
    <>
      <TvPagePresence stage="heute" title={s("Erinnerung")} hint={status} />
      <TvErinnerungStart
        titel={s("Erinnerung")}
        status={status}
        feld={feld}
        karten={karten}
        leer={LEER}
      />
    </>
  );
}
