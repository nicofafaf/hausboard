import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import TvHausStage from "@/components/tv/TvHausStage";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvFace from "@/components/tv/TvFace";
import Welcome from "@/components/ui/Welcome";
import { Icon, iconForTvTopic } from "@/components/ui/hb";
import { canSeeTv } from "@/lib/access";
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
  if (!canSeeTv(viewer)) forbidden();

  const snapshot = await loadSnapshot(todayKey());
  const house = buildTvHouse(snapshot);

  const hint =
    house.floors.length > 0
      ? `${house.floors.length} Etagen · ${house.openCount} offen`
      : "Keine Etagen";
  return (
    <>
      <TvPagePresence stage="haus" title="Haus" hint={hint} />
      <main className="tvb tvhaus-page tvframe tvframe--dock" data-stage="haus" aria-label="Haus am TV">
      <TvFace topic="haus" />
      <div className="tvb__scene">
        <TvHausStage house={house} />
      </div>
      <nav className="tvb__dock tv-card" aria-label="Bereiche">
        {TV_REMOTE_AREAS.map((area) => (
          <span
            key={area.id}
            className={area.id === "haus" ? "tvb__dockitem is-focus" : "tvb__dockitem"}
            aria-current={area.id === "haus" ? "true" : undefined}
          >
            <Icon
              name={iconForTvTopic(area.id)}
              size={24}
              variant={area.id === "haus" ? "filled" : "line"}
            />
            {area.label}
          </span>
        ))}
      </nav>
      </main>
    </>
  );
}
