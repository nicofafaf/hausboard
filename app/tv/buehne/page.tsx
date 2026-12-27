import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvBuehneStart, { type BuehneStartKarte } from "@/components/tv/TvBuehneStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { runningRooms } from "@/lib/games/runtime";
import { TV_STAGE_LABEL, readTvStage } from "@/lib/tv/buehne";
import { AREAS } from "@/lib/shell/areas";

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
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;

  // Was gerade auf der Bühne steht: der gespeicherte Bereich, sonst Heute.
  let stageLabel = "Heute";
  try {
    const stageState = await readTvStage();
    stageLabel = TV_STAGE_LABEL[stageState.stage];
  } catch {
    // Ohne Bühnenstand bleibt der ruhige Standardsatz.
  }

  const status = running
    ? `FamilieParty läuft · Runde ${running.round} von ${running.totalRounds}.`
    : `Die Bühne steht auf ${stageLabel}.`;
  // Das ruhige Feld zeigt die wichtigste Zahl: die Bereiche, die die Seite hat.
  const feld = `${EINTRAEGE.length} Bereiche`;

  return (
    <>
      <TvPagePresence stage="heute" title="Bühne" hint={status} />
      <TvBuehneStart titel="Bühne" status={status} feld={feld} karten={EINTRAEGE} />
    </>
  );
}
