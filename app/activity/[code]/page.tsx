import Link from "next/link";
import { forbidden } from "next/navigation";
import ActivityHand from "@/components/activity/ActivityHand";
import ConnectBoundBar from "@/components/connect/ConnectBoundBar";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { activityNameForViewer, activityPlayerIdForViewer } from "@/lib/activity/server";
import { publicActivity } from "@/lib/activity/engine";
import {
  addActivityPlayer,
  getActivityRoom,
  touchActivityPlayer,
} from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity · HausBoard" };

/** Handy-Seite einer Activity-Runde: Beitritt, Teamwahl, Begriff, Punkte. */
export default async function ActivityRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: raw } = await params;
  const code = raw.replace(/\D/g, "").slice(0, 4);
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();

  const meId = activityPlayerIdForViewer(viewer);
  const name = activityNameForViewer(viewer);
  const guest = viewer.kind !== "family";
  let room = code.length === 4 ? getActivityRoom(code) : null;

  if (!room || !meId) {
    return (
      <div className="act-page">
        <main className="act-hand">
          <h1 className="act-hand__title">Raum beendet</h1>
          <p className="act-hand__hint">
            Diesen Raum gibt es nicht mehr. Räume verschwinden nach zwei Stunden ohne Aktivität.
          </p>
          <Link href="/activity" className="act-hand__primary">
            Neue Runde
          </Link>
        </main>
      </div>
    );
  }

  if (!room.players.some((player) => player.id === meId)) {
    const joined = addActivityPlayer(code, { id: meId, name, guest });
    if (joined.room && joined.room.players.some((player) => player.id === meId)) {
      room = joined.room;
    } else {
      return (
        <div className="act-page">
          <main className="act-hand">
            <h1 className="act-hand__title">Runde läuft schon</h1>
            <p className="act-hand__hint">
              {joined.error ?? "Die Runde läuft bereits."} Du kannst in der nächsten Lobby
              einsteigen. Die Gastgeber-Person eröffnet dann eine neue Partie.
            </p>
            <Link href="/activity" className="act-hand__primary">
              Zurück zu Activity
            </Link>
          </main>
        </div>
      );
    }
  }

  touchActivityPlayer(code, meId);
  const fresh = getActivityRoom(code) ?? room;

  return (
    <div className="act-page">
      <ActivityHand
        code={fresh.code}
        initial={publicActivity(fresh, "play", Date.now(), meId)}
        meId={meId}
      />
      <ConnectBoundBar />
    </div>
  );
}
