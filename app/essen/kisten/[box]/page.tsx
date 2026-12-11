import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import LiveRefresher from "@/components/ui/LiveRefresher";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";
import { ensureWeekPack, getWeekPack } from "@/lib/wochenpack/store";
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

export default async function KistenDetailPage({ params }: { params: Promise<{ box: string }> }) {
  const viewer = await requireFamily();
  const { box } = await params;
  const found = BOXES.find((entry) => entry.id === box);
  if (!found) notFound();
  const boxId = found.id as BoxId;
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);

  const pack =
    boxId === "alltag"
      ? await ensureWeekPack({ weekKey, startsOn, personId: viewer.personId, boxId })
      : await getWeekPack(weekKey, boxId);
  if (!pack) redirect("/essen/kisten");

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
