import DetailPage from "@/components/shell/DetailPage";
import MemoryGame from "@/components/spiele/MemoryGame";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import "@/app/handy-welle5.css";
import "@/app/handy-welle6.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Memory · HausBoard" };

/**
 * Solospiel (Memory): dieselbe Handy-Basis wie die Welle-5-Seiten – ein Kopf,
 * eine Karte, große Kartenziele, ruhiges Press-Feedback.
 */
export default async function SoloGamePage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest" || (viewer.kind === "family" && viewer.role === "GUEST");

  return (
    <DetailPage
      title="Memory"
      icon="gamepad"
      context={<p className="stage__day">Solo · ohne Punkte</p>}
      nav={guest ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <MemoryGame />
    </DetailPage>
  );
}
