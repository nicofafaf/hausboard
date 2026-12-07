import Link from "next/link";
import EveningGame from "@/components/evening/EveningGame";
import Welcome from "@/components/Welcome";
import { canSeeEveningGames } from "@/lib/access";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Abendspiele · HausBoard" };

const COVER = {
  src: "/assets/evening/cover-1280.webp",
  srcSet:
    "/assets/evening/cover-640.webp 640w, /assets/evening/cover-1280.webp 1280w",
  alt: "Kartenfächer und ein Glas Wasser auf dunklem Tisch im warmen Licht",
};

export default async function EveningPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  if (!canSeeEveningGames(viewer)) {
    const guest = viewer.kind === "guest";
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Abendspiele · 18+</p>
          <h1 className="hero__title">Nicht freigeschaltet</h1>
          <p className="hero__meta">
            {guest
              ? "Abendspiele sind nur für Erwachsene in der Familie. Gäste haben keinen Zugang, auch nicht mit Gast-Code."
              : "Dieser Bereich ist für dich noch nicht freigegeben. Ein Admin kann ihn unter Pflegen → Personen für Erwachsene öffnen."}
          </p>
        </section>
        <p className="panel__hint">
          <Link href="/bereich/spiele">Zurück zu den Spielen</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="page">
      <EveningGame cover={COVER} />
      <p className="panel__hint">
        <Link href="/bereich/spiele">Zurück zum Spiele-Hub</Link>
      </p>
    </div>
  );
}
