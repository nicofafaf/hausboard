import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import WeekPackStart from "@/components/wochenpack/WeekPackStart";
import LiveRefresher from "@/components/ui/LiveRefresher";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";
import { getWeekPack } from "@/lib/wochenpack/store";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { getSetting } from "@/lib/repo";
import { DISPLAY_SETTINGS_KEY, parseDisplaySettings } from "@/lib/settings/model";
import "../../../wochenpack.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ box: string }>;
}): Promise<Metadata> {
  const { box } = await params;
  const found = BOXES.find((entry) => entry.id === box);
  return { title: `${found?.label ?? "Kiste"} · Essen · HausBoard` };
}

export default async function KistenDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ box: string }>;
  searchParams: Promise<{ fehler?: string }>;
}) {
  await requireFamily();
  const { box } = await params;
  const { fehler } = await searchParams;
  const found = BOXES.find((entry) => entry.id === box);
  if (!found) notFound();
  const boxId = found.id as BoxId;
  const day = todayKey();
  const weekKey = weekKeyOf(day);

  const pack = await getWeekPack(weekKey, boxId);
  if (!pack) {
    const { freeSlots } = await loadShelf(weekKey);
    const draws = boxId === "alltag" ? 7 : freeSlots;
    return (
      <WeekPackStart
        boxId={boxId}
        label={found.label}
        price={found.price}
        draws={draws}
        error={
          fehler === "voll" || draws === 0
            ? "Die Woche ist voll. Öffne zuerst eine andere Kiste oder tausche ein Gericht."
            : fehler === "taler"
              ? "Für diese Kiste sind zu wenige Taler im Haushalt."
              : fehler
                ? "Mit diesen Vorgaben bleiben zu wenige Gerichte übrig. Bitte Zeit oder Reste ändern."
                : null
        }
      />
    );
  }

  const [peopleCount, displayRaw] = await Promise.all([
    prisma.person.count({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
    }),
    getSetting(DISPLAY_SETTINGS_KEY),
  ]);
  const soundEnabled = parseDisplaySettings(displayRaw).mealSound;

  return (
    <>
      <WeekPackExperience
        pack={pack}
        locked={Boolean(pack.lockedAt)}
        peopleCount={Math.max(1, peopleCount)}
        boxId={boxId}
        soundEnabled={soundEnabled}
      />
      <LiveRefresher />
    </>
  );
}
