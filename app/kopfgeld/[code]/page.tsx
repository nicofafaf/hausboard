import Link from "next/link";
import { forbidden } from "next/navigation";
import ConnectBoundBar from "@/components/connect/ConnectBoundBar";
import KopfgeldHand from "@/components/kopfgeld/KopfgeldHand";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { getKopfgeldRoom, getKopfgeldSicht, joinKopfgeldPlayer } from "@/lib/kopfgeld/runtime";
import { kopfgeldNameForViewer, kopfgeldPlayerIdForViewer } from "@/lib/kopfgeld/server";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kopfgeld · HausBoard" };

function Hinweis({ titel, text }: { titel: string; text: string }) {
  return (
    <div className="kfhand-page">
      <main className="kfhand__ende">
        <p className="kfhand__kicker">KOPFGELD</p>
        <h1>{titel}</h1>
        <p>{text}</p>
        <Link href="/verbinden" className="kfhand__aktion kfhand__link">
          Neuen Code eingeben
        </Link>
      </main>
    </div>
  );
}

/**
 * Handy-Seite einer KOPFGELD-Runde. Wer noch nicht in der Lobby steht, tritt
 * hier mit derselben Kennung wie beim Verbinden bei. Hände, Missionen und
 * eigene Würfel kommen nur in dieser Sitzung an.
 */
export default async function KopfgeldRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const { code: raw } = await params;
  // W9 P3: Testauslöser nur mit HAUSBOARD_TEST_DIALOGE=1 (Prüfserver).
  const testDialog = testDialogAus((await searchParams)?.test_dialog, ["hand"]);
  const code = raw.replace(/\D/g, "").slice(0, 4);
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();

  const meId = kopfgeldPlayerIdForViewer(viewer);
  if (!meId) forbidden();
  const name = kopfgeldNameForViewer(viewer);
  const istGast = viewer.kind !== "family";

  let room = code.length === 4 ? getKopfgeldRoom(code) : null;
  if (!room) {
    return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code." />;
  }

  const vorhanden = room.spieler.some((s) => s.id === meId);
  if (!vorhanden) {
    if (room.status !== "LOBBY") {
      return <Hinweis titel="Nicht dabei" text="Diese Runde läuft bereits. Tritt in der Lobby über den aktuellen Code bei." />;
    }
    const beitritt = joinKopfgeldPlayer(code, { id: meId, name, istGast });
    if (!beitritt.ok) {
      return (
        <Hinweis
          titel="Beitritt nicht möglich"
          text={beitritt.fehler ?? "Die Lobby nimmt gerade niemanden mehr auf."}
        />
      );
    }
    room = getKopfgeldRoom(code);
    if (!room) {
      return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code." />;
    }
  }

  const sicht = getKopfgeldSicht(code, meId);
  if (!sicht || sicht.art !== "hand") {
    return <Hinweis titel="Runde beendet" text="Der Raum ist nicht mehr erreichbar. Der Fernseher zeigt den nächsten Code." />;
  }

  return (
    <div className="kfhand-page">
      <KopfgeldHand code={code} initial={sicht} meId={meId} testDialog={testDialog} />
      <ConnectBoundBar />
    </div>
  );
}
