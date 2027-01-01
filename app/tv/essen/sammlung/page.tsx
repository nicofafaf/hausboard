import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import TvCollection from "@/components/essen/TvCollection";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { TV_COLLECTION_PAGE_SIZE, loadCollection } from "@/lib/wochenpack/collection";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sammlung am TV · HausBoard" };

export default async function CollectionTvPage({
  searchParams,
}: {
  searchParams: Promise<{ stufe?: string; seite?: string }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const { s } = await serverS();
  const params = await searchParams;
  const requested = Math.trunc(Number(params.seite ?? "1"));
  const page = Number.isFinite(requested) && requested > 0 ? requested : 1;
  const view = await loadCollection({
    stage: params.stufe,
    page,
    pageSize: TV_COLLECTION_PAGE_SIZE,
  });
  return (
    <>
      <TvPagePresence stage="essen" title={s("Sammlung")} hint={s("Gerichte aus der Kiste")} />
      <TvCollection view={view} />
    </>
  );
}
