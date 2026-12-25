import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvKistenStart, { type KistenKarte } from "@/components/tv/TvKistenStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import {
  CHEST_BY_ID,
  KISTEN_ORDER,
  canOpenChest,
  chestPrice,
  chestRequiresKey,
} from "@/lib/kisten/staffel";
import { loadKistenOverview } from "@/lib/kisten/store";
import "@/components/kisten/kisten.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kistenstaffel · TV · HausBoard" };

/** Kistenstaffel am TV: eigenes Keyart, Kopf wie der Start, die sieben Kisten als Karten. */
export default async function TvKistenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const overview = await loadKistenOverview();
  const { balance, freeAlltagUsed } = overview;
  const schluessel = overview.mythicKeys.available;

  // Der Satz nennt die Kiste, die jetzt als Nächstes dran ist: mit Schlüssel
  // die Mythic-Kiste, sonst die höchste Kiste, die der Stand gerade erlaubt.
  let status: string;
  if (schluessel > 0) {
    status = "Nächste Kiste: Mythic-Kiste mit Schlüssel.";
  } else {
    const naechste = [...KISTEN_ORDER]
      .reverse()
      .find((id) => canOpenChest(id, balance, freeAlltagUsed, schluessel));
    if (!naechste) {
      status = "Keine Kiste ist gerade bezahlbar.";
    } else if (naechste === "alltag" && !freeAlltagUsed) {
      status = "Nächste Kiste: Alltagskiste, diese Woche gratis.";
    } else {
      status = `Nächste Kiste: ${CHEST_BY_ID[naechste].label} für ${chestPrice(naechste, freeAlltagUsed)} Taler.`;
    }
  }

  // Das ruhige Feld zeigt die wichtigste Zahl: den Talerstand.
  const feld = `${balance} Taler`;

  // Stand je Kiste: Preis, Gratis-Zug oder Schlüssel; was sie bringt, ist das Ziel der Kiste.
  const karten: KistenKarte[] = KISTEN_ORDER.map((id) => {
    const chest = CHEST_BY_ID[id];
    const preis = chestPrice(id, freeAlltagUsed);
    const stand = chestRequiresKey(id)
      ? schluessel > 0
        ? `${schluessel} Schlüssel`
        : "Kein Schlüssel"
      : preis === 0
        ? "Gratis"
        : `${preis} Taler`;
    return {
      slug: id,
      titel: chest.label,
      stand,
      bringt: chest.target,
      href: "/tv/buehne",
    };
  });

  return (
    <>
      <TvPagePresence stage="kisten" title="Kistenstaffel" hint={status} />
      <TvKistenStart titel="Kistenstaffel" status={status} feld={feld} karten={karten} />
    </>
  );
}
