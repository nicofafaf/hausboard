import type { Metadata } from "next";
import HandyPage from "@/components/start/HandyPage";
import BonFoto from "@/components/haushalt/BonFoto";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { shortDate, weekdayLong } from "@/lib/muell/karte";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bon und Kühlschrank · HausBoard" };

/**
 * W5.10: Bon/Kühlschrank-Foto am Handy. Zwei lokale Fotos bleiben auf dem
 * Gerät; nichts wird hochgeladen.
 */
export default async function BonFotoPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const day = todayKey();
  const dateLabel = `${weekdayLong(day)}, ${shortDate(day)}`;

  return (
    <HandyPage
      seite="essen"
      ariaLabel="Bon und Kühlschrank"
      titel="Bon"
      dateLabel={dateLabel}
      status="Kassenzettel und Kühlschrank, nur auf diesem Gerät."
      feld="Foto anhängen"
      bg="/art/keyart/start/essen.jpg"
      bgPosition="52% center"
    >
      <div className="hstart__stage">
        <BonFoto />
      </div>
    </HandyPage>
  );
}
