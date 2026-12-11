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
    return (
      <WeekPackStart
        boxId={boxId}
        label={found.label}
        price={found.price}
        error={
          fehler === "taler"
            ? "Für diese Kiste sind zu wenige Taler im Haushalt."
            : fehler
              ? "Mit diesen Vorgaben bleiben zu wenige Gerichte übrig. Bitte Zeit oder Reste ändern."
              : null
        }
      />
    );
  }

  const peopleCount = await prisma.person.count({
    where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
  });

  return (
    <>
      <WeekPackExperience
        pack={pack}
        locked={Boolean(pack.lockedAt)}
        peopleCount={Math.max(1, peopleCount)}
        boxId={boxId}
      />
      <LiveRefresher />
    </>
  );
}
