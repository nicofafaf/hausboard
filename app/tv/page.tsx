import type { Metadata } from "next";
import { Suspense } from "react";
import { forbidden } from "next/navigation";
import TvDiashow from "@/components/tv/TvDiashow";
import TvDiashowSkeleton from "@/components/tv/TvDiashowSkeleton";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { isDayKey, todayKey } from "@/lib/date";
import { loadTvDiashow } from "@/lib/tv/diashow";
import "@/components/tv/tv-diashow.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/**
 * /tv ist die Dia-Show für alle: sechs Folien im 12-Sekunden-Takt, eine untere
 * Leiste mit drei Zielen. Über `?tag=YYYY-MM-DD` lässt sich ein Tag prüfen;
 * Gäste sehen nur eigenes und gemeinsames.
 */
export default async function TvPage({
  searchParams,
}: {
  searchParams?: Promise<{ tag?: string | string[] | string[][] }>;
}) {
  const viewer = await getTvPageViewer();
  if (!canSeeTv(viewer)) forbidden();
  const params = searchParams ? await searchParams : undefined;
  const rawTag = Array.isArray(params?.tag) ? params?.tag[0] : params?.tag;
  const tag = typeof rawTag === "string" && isDayKey(rawTag) ? rawTag : todayKey();
  const role = (viewer as { role?: string } | null)?.role;
  const guestId = role === "GUEST" ? ((viewer as { personId?: string; id?: string }).personId ?? (viewer as { id?: string }).id ?? null) : null;
  return (
    <Suspense fallback={<TvDiashowSkeleton />}>
      <TvDiashowInhalt tag={tag} guestId={guestId} />
    </Suspense>
  );
}

async function TvDiashowInhalt({ tag, guestId }: { tag: string; guestId: string | null }) {
  const data = await loadTvDiashow(tag, { guestId });
  return <TvDiashow data={data} />;
}
