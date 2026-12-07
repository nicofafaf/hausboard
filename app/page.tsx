import AreaCarousel from "@/components/shell/AreaCarousel";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import "./(shell)/shell.css";

export const dynamic = "force-dynamic";

/**
 * Startbildschirm der Konsole: sechs Bereiche, einer pro Bildschirm.
 * Die Tagesansicht liegt jetzt unter /heute.
 */
export default async function ConsolePage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  return <AreaCarousel />;
}
