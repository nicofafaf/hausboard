import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import KistenStaffelPhone from "@/components/kisten/KistenStaffelPhone";
import { requireFamily } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadKistenOverview } from "@/lib/kisten/store";
import "../../../wochenpack.css";
import "../../../../components/kisten/kisten.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kistenstaffel · Essen · HausBoard" };

/** Handy: Kisten wählen, offene Chancen lesen, ziehen. Eine Sache im Bild. */
export default async function KistenStaffelPage() {
  await requireFamily();
  const weekKey = weekKeyOf(todayKey());
  const overview = await loadKistenOverview(weekKey);

  return (
    <EssenShell
      title="Kistenstaffel"
      sentence="Sieben Kisten von mattem Ton bis zum schwarzen Kern mit Messingkante. Jede zeigt ihre Chancen offen."
      week={weekKey.split("-W")[1]}
      back={{ href: "/essen/kisten" }}
    >
      <KistenStaffelPhone initial={overview} />
    </EssenShell>
  );
}
