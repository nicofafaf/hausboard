import type { Metadata } from "next";
import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import PackLibrary from "@/components/packs/PackLibrary";
import { getViewer } from "@/lib/auth";
import { loadPackLibrary } from "@/lib/packs/store";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Packs · HausBoard" };

/** Rezept-Kisten: vier Packs, sieben Karten, kein Einsatz. */
export default async function PacksPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const library = await loadPackLibrary();

  return (
    <DetailPage
      title="Packs"
      icon="box"
      context={<p className="stage__day">{library.totalOwned} Gerichte in den Serien</p>}
      nav={AREA_NAV}
      activeHref="/packs"
      back={{ href: "/essen" }}
      action={
        <SekundaerKnopf href="/packs/sammlung">
          <Icon name="book" size={18} /> Sammlung
        </SekundaerKnopf>
      }
    >
      <PackLibrary library={library} />
    </DetailPage>
  );
}
