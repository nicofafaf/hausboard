import Link from "next/link";
import { forbidden } from "next/navigation";
import { getViewer } from "@/lib/auth";
import {
  getSchwarzmarktRoom,
  getSchwarzmarktSicht,
  joinSchwarzmarktPlayer,
} from "@/lib/schwarzmarkt/runtime";
import {
  schwarzmarktNameForViewer,
  schwarzmarktPlayerIdForViewer,
} from "@/lib/schwarzmarkt/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Schwarzmarkt · HausBoard" };

function Hinweis({ titel, text }: { titel: string; text: string }) {
  return (
    <main style={{ padding: 24, color: "#f2efe9", background: "#0b0d10", minHeight: "100vh" }}>
      <p>SCHWARZMARKT</p>
      <h1>{titel}</h1>
      <p>{text}</p>
      <Link href="/verbinden">Neuen Code eingeben</Link>
    </main>
  );
}

/**
 * Handy-Seite einer SCHWARZMARKT-Runde. Wer noch nicht in der Lobby steht,
 * tritt hier mit derselben Kennung wie beim Verbinden bei.
 */
export default async function SchwarzmarktRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = raw.replace(/\D/g, "").slice(0, 4);
  const viewer = await getViewer();
  if (!viewer) {
    return <Hinweis titel="Anmelden" text="Bitte melde dich zuerst an." />;
  }
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();

  const meId = schwarzmarktPlayerIdForViewer(viewer);
  if (!meId) forbidden();
  const name = schwarzmarktNameForViewer(viewer);
  const istGast = viewer.kind !== "family";

  let room = code.length === 4 ? getSchwarzmarktRoom(code) : null;
  if (!room) {
    return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code." />;
  }
  const vorhanden = room.spieler.some((s) => s.id === meId);
  if (!vorhanden) {
    if (room.status !== "LOBBY") {
      return <Hinweis titel="Nicht dabei" text="Das Spiel läuft bereits. Tritt in der Lobby über den aktuellen Code bei." />;
    }
    const beitritt = joinSchwarzmarktPlayer(code, { id: meId, name, istGast });
    if (!beitritt.ok) {
      return <Hinweis titel="Beitritt nicht möglich" text={beitritt.fehler ?? "Die Lobby nimmt gerade niemanden mehr auf."} />;
    }
    room = getSchwarzmarktRoom(code);
    if (!room) return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr." />;
  }
  const sicht = getSchwarzmarktSicht(code, meId);
  if (!sicht || sicht.art !== "hand") {
    return <Hinweis titel="Runde beendet" text="Der Raum ist nicht mehr erreichbar." />;
  }
  return (
    <main style={{ padding: 24, color: "#f2efe9", background: "#0b0d10", minHeight: "100vh" }}>
      <p>SCHWARZMARKT</p>
      <h1>{sicht.me.name}</h1>
      <p>Kontostand: {sicht.me.geld} € · Leben: {sicht.me.leben}</p>
    </main>
  );
}
