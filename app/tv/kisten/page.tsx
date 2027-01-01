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
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kistenstaffel · TV · HausBoard" };

/** Kistenstaffel am TV: eigenes Keyart, Kopf wie der Start, die sieben Kisten als Karten. */
export default async function TvKistenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const overview = await loadKistenOverview();
  const { balance, freeAlltagUsed } = overview;
  const schluessel = overview.mythicKeys.available;

  // Der Satz nennt die Kiste, die jetzt als Nächstes dran ist: mit Schlüssel
  // die Mythic-Kiste, sonst die höchste Kiste, die der Stand gerade erlaubt.
  let status: string;
  if (schluessel > 0) {
    status = s("Nächste Kiste: Mythic-Kiste mit Schlüssel.");
  } else {
    const naechste = [...KISTEN_ORDER]
      .reverse()
      .find((id) => canOpenChest(id, balance, freeAlltagUsed, schluessel));
    if (!naechste) {
      status = s("Keine Kiste ist gerade bezahlbar.");
    } else if (naechste === "alltag" && !freeAlltagUsed) {
      status = s("Nächste Kiste: Alltagskiste, diese Woche gratis.");
    } else {
      status = s("Nächste Kiste: {x} für {n} Taler.", { x: s(CHEST_BY_ID[naechste].label), n: chestPrice(naechste, freeAlltagUsed) });
    }
  }

  // Das ruhige Feld zeigt die wichtigste Zahl: den Talerstand.
  const feld = s("{n} Taler", { n: balance });

  // Stand je Kiste: Preis, Gratis-Zug oder Schlüssel; was sie bringt, ist das Ziel der Kiste.
  const karten: KistenKarte[] = KISTEN_ORDER.map((id) => {
    const chest = CHEST_BY_ID[id];
    const preis = chestPrice(id, freeAlltagUsed);
    const stand = chestRequiresKey(id)
      ? schluessel > 0
        ? s("{n} Schlüssel", { n: schluessel })
        : s("Kein Schlüssel")
      : preis === 0
        ? s("Gratis")
        : s("{n} Taler", { n: preis });
    return {
      slug: id,
      titel: s(chest.label),
      stand,
      bringt: s(chest.target),
      href: "/tv/buehne",
    };
  });

  return (
    <>
            <TvPagePresence stage="kisten" title={s("Kistenstaffel")} hint={status} />
      <TvKistenStart titel={s("Kistenstaffel")} status={status} feld={feld} karten={karten} />
    </>
  );
}
