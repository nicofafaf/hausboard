import Link from "next/link";
import PartyTv from "@/components/party/PartyTv";
import { partyView } from "@/lib/party/game";
import { getParty } from "@/lib/party/runtime";

export const dynamic = "force-dynamic";

/** Öffentliche Anzeige für den Fernseher: nur das Brett und wer dran ist. */
export default async function PartyTvPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const party = getParty(code);
  if (!party) {
    return (
      <main className="game-tv">
        <h1 className="game-tv__title">Partie beendet</h1>
        <p className="game-tv__hint">
          <Link href="/party">Neue Partie aufmachen</Link>
        </p>
      </main>
    );
  }

  return <PartyTv code={code} initial={partyView(party)} />;
}
