import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import KistenRegal from "@/components/essen/KistenRegal";
import { Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kisten · Essen · HausBoard" };

export default async function KistenPage() {
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const { boxes, balance, freeSlots } = await loadShelf(weekKey);
  const hasPack = boxes.some((entry) => entry.open);

  return (
    <EssenShell
      title="Kisten"
      icon="chest"
      sentence={
        hasPack
          ? "Drei Kisten, je sieben Züge. Die Alltagskiste ist gratis, die anderen kosten Taler aus Aufgaben und Partie."
          : undefined
      }
      week={weekKey.split("-W")[1]}
      back={{ href: "/essen" }}
      action={
        <SekundaerKnopf href="/essen">
          <Icon name="plate" size={18} /> Essen
        </SekundaerKnopf>
      }
    >
      <Karte as="section" aria-labelledby="kistenstaffel-teaser">
        <p className="ess__kicker">Kistenstaffel</p>
        <h2 className="ess__blocktitle" id="kistenstaffel-teaser">
          <Icon name="chest" size={22} /> Sieben Kisten von Nachttisch bis Mythic.
        </h2>
        <p>
          Jede Kiste hat ihr eigenes Material, ihren Klang und ihren Zug. Die Chancen stehen offen auf der Karte.
          Die Mythic-Kiste öffnet sich nur mit einem Mythic-Schlüssel aus einer echten Wochenleistung.
        </p>
        <PrimaerKnopf href="/essen/kisten/staffel">
          <Icon name="play" size={18} /> Kistenstaffel öffnen
        </PrimaerKnopf>
      </Karte>
      <KistenRegal boxes={boxes} balance={balance} freeSlots={freeSlots} />
      {hasPack ? (
        <Karte as="section">
          <h2 className="ess__blocktitle">
            <Icon name="info" size={22} /> So ziehen die Kisten
          </h2>
          <p>
            Jede Kiste zeigt ihre fünf Stufen mit Anteil. Züge verfallen Sonntag um 23:59 und bleiben danach im
            Rückblick. Taler werden ausgegeben, nie gesetzt; Züge gibt es nicht nachzukaufen.
          </p>
          <p className="ess__quiet">Woche ab {startsOn.slice(8, 10)}.{startsOn.slice(5, 7)}.</p>
        </Karte>
      ) : null}
    </EssenShell>
  );
}
