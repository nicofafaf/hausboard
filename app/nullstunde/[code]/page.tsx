import Link from "next/link";
import { forbidden } from "next/navigation";
import ConnectBoundBar from "@/components/connect/ConnectBoundBar";
import NullstundeHand from "@/components/nullstunde/NullstundeHand";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { getNullstundeRoom, getNullstundeSicht, joinNullstundePlayer } from "@/lib/nullstunde/runtime";
import { nullstundeNameForViewer, nullstundePlayerIdForViewer } from "@/lib/nullstunde/server";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nullstunde · HausBoard" };

function Hinweis({ titel, text }: { titel: string; text: string }) {
  return (
    <div className="nsh-page">
      <main className="nsh-ende">
        <p className="nsh-ende__kicker">NULLSTUNDE</p>
        <h1>{titel}</h1>
        <p>{text}</p>
        <Link href="/verbinden" className="nsh-ende__link">
          Neuen Code eingeben
        </Link>
      </main>
    </div>
  );
}

/**
 * Handy-Seite einer NULLSTUNDE-Runde. Wer noch nicht in der Lobby steht, tritt
 * hier mit derselben Kennung wie beim Verbinden bei. Rollen, Hinweise und
 * Aufträge kommen nur in dieser Sitzung an und nur für die eigene Person.
 */
export default async function NullstundeRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const { code: raw } = await params;
  // W9 P3: Testauslöser nur mit HAUSBOARD_TEST_DIALOGE=1 (Prüfserver).
  const testDialog = testDialogAus((await searchParams)?.test_dialog, ["dossier"]);
  const code = raw.replace(/\D/g, "").slice(0, 4);
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();

  const meId = nullstundePlayerIdForViewer(viewer);
  if (!meId) forbidden();
  const name = nullstundeNameForViewer(viewer);
  const istGast = viewer.kind !== "family";

  let room = code.length === 4 ? getNullstundeRoom(code) : null;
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
    const beitritt = joinNullstundePlayer(code, { id: meId, name, istGast });
    if (!beitritt.ok) {
      return (
        <Hinweis
          titel="Beitritt nicht möglich"
          text={beitritt.fehler ?? "Die Lobby nimmt gerade niemanden mehr auf."}
        />
      );
    }
    room = getNullstundeRoom(code);
    if (!room) {
      return <Hinweis titel="Runde beendet" text="Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code." />;
    }
  }

  const sicht = getNullstundeSicht(code, meId);
  if (!sicht || sicht.art !== "hand") {
    return (
      <Hinweis titel="Runde beendet" text="Der Raum ist nicht mehr erreichbar. Der Fernseher zeigt den nächsten Code." />
    );
  }

  return (
    <>
      <NullstundeHand code={code} initial={sicht} meId={meId} testDialog={testDialog} />
      <ConnectBoundBar />
    </>
  );
}
