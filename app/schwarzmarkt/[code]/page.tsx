import Link from "next/link";
import { forbidden } from "next/navigation";
import ConnectBoundBar from "@/components/connect/ConnectBoundBar";
import SchwarzmarktHand from "@/components/schwarzmarkt/SchwarzmarktHand";
import Welcome from "@/components/ui/Welcome";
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
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Schwarzmarkt · HausBoard" };

function Hinweis({ titel, text }: { titel: string; text: string }) {
  return (
    <main className="smh" data-sm-hand="1" data-sm-ende>
      <div className="smh__ende">
        <p className="smh__kicker">SCHWARZMARKT</p>
        <h1 className="smh__titel">{titel}</h1>
        <p className="smh__text">{text}</p>
        <Link href="/verbinden" className="smh__btn">
          Neuen Code eingeben
        </Link>
      </div>
    </main>
  );
}

/**
 * Handy-Seite einer SCHWARZMARKT-Runde. Wer noch nicht in der Lobby steht, tritt
 * hier mit derselben Kennung wie beim Verbinden bei. Rollen, Hinweise und der
 * Koffer-Inhalt kommen nur in dieser Sitzung an und nur für die eigene Person.
 */
export default async function SchwarzmarktRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const { code: raw } = await params;
  // W9 P3: Testauslöser nur mit HAUSBOARD_TEST_DIALOGE=1 (Prüfserver).
  const testDialog = testDialogAus((await searchParams)?.test_dialog, ["tresor"]);
  const code = raw.replace(/\D/g, "").slice(0, 4);
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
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
      return (
        <Hinweis
          titel="Nicht dabei"
          text="Diese Runde läuft bereits. Tritt in der Lobby über den aktuellen Code bei."
        />
      );
    }
    const beitritt = joinSchwarzmarktPlayer(code, { id: meId, name, istGast });
    if (!beitritt.ok) {
      return (
        <Hinweis
          titel="Beitritt nicht möglich"
          text={beitritt.fehler ?? "Die Lobby nimmt gerade niemanden mehr auf."}
        />
      );
    }
    room = getSchwarzmarktRoom(code);
    if (!room) {
      return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code." />;
    }
  }

  const sicht = getSchwarzmarktSicht(code, meId);
  if (!sicht || sicht.art !== "hand") {
    return (
      <Hinweis titel="Runde beendet" text="Der Raum ist nicht mehr erreichbar. Der Fernseher zeigt den nächsten Code." />
    );
  }

  return (
    <>
      <SchwarzmarktHand code={code} initial={sicht} meId={meId} testDialog={testDialog} />
      <ConnectBoundBar />
    </>
  );
}
