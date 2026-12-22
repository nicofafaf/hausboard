import type { Metadata } from "next";
import ChronikTv from "@/components/chronik/ChronikTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { loadChronik } from "@/lib/mythic/chronik";
import "./chronik-tv.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hauschronik · TV · HausBoard" };

/** Hauschronik groß am TV: Mythic im warmen Licht, lesbar aus drei Metern, kein Scrollen. */
export default async function TvChronikPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const entries = await loadChronik(12);
  return (
    <>
      <TvPagePresence stage="chronik" title="Hauschronik" hint="Mythic am TV" />
      <ChronikTv initial={entries} />
    </>
  );
}
