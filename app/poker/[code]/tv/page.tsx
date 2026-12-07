import Link from "next/link";
import PokerTv from "@/components/cards/PokerTv";
import { pokerView } from "@/lib/cards/poker";
import { getPoker } from "@/lib/cards/pokerRuntime";

export const dynamic = "force-dynamic";

/** Öffentliche Anzeige: lesbar ohne Anmeldung, nur der Tisch – keine Hände. */
export default async function PokerTvPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const table = getPoker(code);
  if (!table) {
    return (
      <main className="game-tv">
        <h1 className="game-tv__title">Tisch beendet</h1>
        <p className="game-tv__hint">
          <Link href="/poker">Neuen Tisch aufmachen</Link>
        </p>
      </main>
    );
  }

  return <PokerTv code={code} initial={pokerView(table)} />;
}
