import type { Metadata } from "next";
import TvPairPage from "@/components/tv/TvPairPage";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import "./koppeln-tv.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Koppeln · TV · HausBoard" };

/** Eigene TV-Seite: Handy als Fernbedienung koppeln. */
export default async function TvKoppelnPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  return <TvPairPage tvMode={viewer.role === "TV"} />;
}
