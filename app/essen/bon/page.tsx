import type { Metadata } from "next";
import HandyPage from "@/components/start/HandyPage";
import BonFoto from "@/components/haushalt/BonFoto";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bon und Kühlschrank · HausBoard" };

/**
 * W5.10: Bon/Kühlschrank-Foto am Handy. Zwei lokale Fotos bleiben auf dem
 * Gerät; nichts wird hochgeladen.
 */
export default async function BonFotoPage() {
  const { s } = await serverS();
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const day = todayKey();
  const dateLabel = `${s(weekdayLong(day))}, ${shortDate(day)}`;

  return (
    <HandyPage
      seite="essen"
      ariaLabel={s("Bon und Kühlschrank")}
      titel={s("Bon")}
      dateLabel={dateLabel}
      status={s("Kassenzettel und Kühlschrank, nur auf diesem Gerät.")}
      feld={s("Foto anhängen")}
      bg="/art/keyart/start/essen.jpg"
      bgPosition="52% center"
    >
      <div className="hstart__stage">
        <BonFoto />
      </div>
    </HandyPage>
  );
}
