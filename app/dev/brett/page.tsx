import { notFound } from "next/navigation";
import BrettBuehne from "./BrettBuehne";

export const metadata = { title: "FamilieParty · Brett-Messbühne" };

/**
 * Messbühne für das 3D-Brett: dieselbe Szene wie am TV, ohne Hülle und
 * Seitenleiste. Nur für Entwicklung und QA (`FP_DEV_ROUTE=1` im Bau).
 *
 * `/dev/brett?profil=tv` oder `?profil=phone`. Die Szene zeichnet dauerhaft,
 * damit die Bildrate und `renderer.info` messbar sind. Werte stehen als
 * `data-*` am Element `#brett-messung`.
 */
export default async function BrettMessPage({
  searchParams,
}: {
  searchParams: Promise<{ profil?: string }>;
}) {
  if (process.env.NODE_ENV === "production" && process.env.FP_DEV_ROUTE !== "1") notFound();
  const params = await searchParams;
  const profile = params.profil === "phone" ? "phone" : "tv";
  return <BrettBuehne profile={profile} />;
}
