import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvBuehneStart, { type BuehneStartKarte } from "@/components/tv/TvBuehneStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { runningRooms } from "@/lib/games/runtime";
import { TV_STAGE_LABEL, readTvStage } from "@/lib/tv/buehne";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bühne · TV · HausBoard" };

/** Die vorhandenen Einträge der Seite: dieselben sechs Bereiche wie bisher. */
const EINTRAEGE: BuehneStartKarte[] = [
  { slug: "heute", titel: "Heute", zustand: "Start am TV", href: "/tv", symbol: "heute" },
  { slug: "essen", titel: "Essen", zustand: "Was es gibt", href: "/tv/essen", symbol: "essen" },
  { slug: "haus", titel: "Haus", zustand: "Was ansteht", href: "/tv/haus", symbol: "haus" },
  { slug: "tv", titel: "TV", zustand: "Steuern", href: "/tv/uebersicht", symbol: "tv" },
  { slug: "spiele", titel: "Spiele", zustand: "Runde läuft", href: "/tv/spiele", symbol: "spiele" },
  {
    slug: "uebersicht",
    titel: "Übersicht",
    zustand: "Alle Flächen",
    href: "/tv/uebersicht",
    symbol: "uebersicht",
  },
];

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
