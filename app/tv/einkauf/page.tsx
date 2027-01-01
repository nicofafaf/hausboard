import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvEinkauf from "@/components/tv/TvEinkauf";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { listShoppingItems } from "@/lib/repo";
import { buildTvEinkauf, type TvEinkaufView } from "@/lib/tv/einkauf";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Einkauf · TV · HausBoard" };

/** W5 P9: große Einkaufsliste am TV, live ohne Neuladen. */
export default async function TvEinkaufPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const { s } = await serverS();

  let initial: TvEinkaufView;
  try {
    initial = buildTvEinkauf(await listShoppingItems());
  } catch {
    initial = buildTvEinkauf([]);
  }

  return (
    <>
      <TvPagePresence stage="haushalt" title={s("Einkauf")} hint={s("Einkaufsliste")} sync={false} />
      <TvEinkauf initial={initial} />
    </>
  );
}
