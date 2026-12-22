import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import KistenStaffelPhone from "@/components/kisten/KistenStaffelPhone";
import { requireFamily } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadKistenOverview } from "@/lib/kisten/store";
import { getSetting } from "@/lib/repo";
import { DISPLAY_SETTINGS_KEY, parseDisplaySettings } from "@/lib/settings/model";
import "../../../wochenpack.css";
import "../../../../components/kisten/kisten.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kistenstaffel · Essen · HausBoard" };

/** Handy: Kisten wählen, offene Chancen lesen, ziehen. Eine Sache im Bild. */
export default async function KistenStaffelPage() {
  await requireFamily();
  const weekKey = weekKeyOf(todayKey());
  const [overview, displayRaw] = await Promise.all([
    loadKistenOverview(weekKey),
    getSetting(DISPLAY_SETTINGS_KEY),
  ]);
  const soundEnabled = parseDisplaySettings(displayRaw).mealSound;

  return (
    <EssenShell
      title="Kistenstaffel"
      sentence="Sieben Kisten von mattem Ton bis zum schwarzen Kern mit Messingkante. Jede zeigt ihre Chancen offen."
      week={weekKey.split("-W")[1]}
      back={{ href: "/essen/kisten" }}
    >
      <KistenStaffelPhone initial={overview} soundEnabled={soundEnabled} />
    </EssenShell>
  );
}
