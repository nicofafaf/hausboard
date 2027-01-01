import Link from "next/link";
import { cookies } from "next/headers";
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
import { CONNECT_COOKIE } from "@/lib/connect/code";
import { getBindingRecord } from "@/lib/connect/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity · HausBoard" };

/** Handy-Seite einer Activity-Runde: direkt dabei, Begriff, Punkte. */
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
  // Am TV als Zuschauer eingestellt? Dann bleibt das Handy draußen – auch
  // nach dem Neuladen der Seite.
  const token = (await cookies()).get(CONNECT_COOKIE)?.value ?? null;
  const binding = token ? getBindingRecord(token) : null;
  const spectator = Boolean(
    binding && binding.releasedAt === null && binding.identityKey === meId && binding.role === "zuschauer",
  );
  let room = code.length === 4 ? getActivityRoom(code) : null;

  if (!room || !meId || room.closed) {
    return (
      <div className="act-page">
        <main className="act-hand">
          <h1 className="act-hand__title">Lobby geschlossen</h1>
          <p className="act-hand__hint">Der Code gilt nicht mehr.</p>
          <Link href="/verbinden" className="act-hand__primary">
            Neuen Code eingeben
          </Link>
        </main>
        <ConnectBoundBar />
      </div>
    );
  }

  if (!spectator && !room.players.some((player) => player.id === meId)) {
    const joined = addActivityPlayer(code, { id: meId, name, guest });
    if (joined.room && joined.room.players.some((player) => player.id === meId)) {
      room = joined.room;
    } else if (joined.error === "Warte, bis die Runde zu Ende ist.") {
      return (
        <div className="act-page">
          <main className="act-hand" data-act-waiting>
            <h1 className="act-hand__title">Warte, bis die Runde zu Ende ist.</h1>
            <p className="act-hand__hint">Die Lobby öffnet wieder, sobald die Partie beendet ist.</p>
          </main>
          <ConnectBoundBar />
        </div>
      );
    } else {
      return (
        <div className="act-page">
          <main className="act-hand">
            <h1 className="act-hand__title">Partie beendet</h1>
            <p className="act-hand__hint">
              {joined.error ?? "Die Partie ist vorbei."} Der Fernseher zeigt den nächsten Code.
            </p>
            <Link href="/verbinden" className="act-hand__primary">
              Neuen Code eingeben
            </Link>
          </main>
          <ConnectBoundBar />
        </div>
      );
    }
  }

  if (!spectator) touchActivityPlayer(code, meId);
  const fresh = getActivityRoom(code) ?? room;

  return (
    <div className="act-page">
      <ActivityHand
        code={fresh.code}
        initial={publicActivity(fresh, "play", Date.now(), meId)}
        meId={meId}
        adminRolle={viewer.kind === "family" && viewer.role === "ADMIN"}
      />
      <ConnectBoundBar />
    </div>
  );
}
