import type { Metadata } from "next";
import TvHausStage from "@/components/tv/TvHausStage";
import TvFace from "@/components/tv/TvFace";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { loadSnapshot } from "@/lib/repo";
import { TV_REMOTE_AREAS } from "@/lib/tv/remote";
import "../buehne/buehne.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Haus · TV · HausBoard" };

/** Das Haus mit Etagen groß am TV: eigene Stufe mit Bühnenrahmen und Dock. */
export default async function TvHausPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const snapshot = await loadSnapshot(todayKey());
  const house = buildTvHouse(snapshot);

  return (
    <main className="tvb tvhaus-page tvframe tvframe--dock" data-stage="haus" aria-label="Haus am TV">
      <TvFace topic="haus" />
      <div className="tvb__scene">
        <TvHausStage house={house} />
      </div>
      <nav className="tvb__dock" aria-label="Bereiche">
        {TV_REMOTE_AREAS.map((area) => (
          <span
            key={area.id}
            className={area.id === "haus" ? "tvb__dockitem is-focus" : "tvb__dockitem"}
            aria-current={area.id === "haus" ? "true" : undefined}
          >
            {area.label}
          </span>
        ))}
      </nav>
    </main>
  );
}
