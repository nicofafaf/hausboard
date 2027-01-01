import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvBuehneStart, { type BuehneStartKarte } from "@/components/tv/TvBuehneStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { runningRooms } from "@/lib/games/runtime";
import { AREAS } from "@/lib/shell/areas";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bühne · TV · HausBoard" };

/** Die fünf Bereiche aus lib/shell/areas.ts, für den TV mit eigenem Ziel. */
const SYMBOL: Record<string, BuehneStartKarte["symbol"]> = {
  heute: "heute",
  alltag: "alltag",
  kueche: "kueche",
  spiele: "spiele",
  haus: "haus",
};

const EINTRAEGE: BuehneStartKarte[] = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area) => ({
    slug: area.id,
    titel: area.title,
    zustand: area.hint,
    href: area.tvHref,
    symbol: SYMBOL[area.id] ?? "haus",
  }));

/** Bühne am TV: Keyart, Kopf, Status und die sechs vorhandenen Einträge als Karten. */
export default async function TvBuehnePage() {
  const { s } = await serverS();
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;

  // Runde 17: keine Erklärzeilen. Nur eine laufende FamilieParty nennt ihren Stand.
  const status = running
    ? s("FamilieParty läuft · Runde {r} von {t}.", { r: running.round, t: running.totalRounds })
    : "";
  const feld = "";

  return (
    <>
      <TvPagePresence stage="heute" title="Bühne" hint={status || "Bühne"} />
      <TvBuehneStart titel={s("Bühne")} status={status} feld={feld} karten={EINTRAEGE.map((k) => ({ ...k, titel: s(k.titel), zustand: s(k.zustand) }))} />
    </>
  );
}
