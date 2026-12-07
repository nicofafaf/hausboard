import Link from "next/link";
import SchwimmenTv from "@/components/cards/SchwimmenTv";
import { schwimmenView } from "@/lib/cards/schwimmen";
import { getSchwimmen } from "@/lib/cards/schwimmenRuntime";

export const dynamic = "force-dynamic";

/** Öffentliche Anzeige: lesbar ohne Anmeldung, nur der Tisch – keine Hände. */
export default async function CardTableTvPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const table = getSchwimmen(code);
  if (!table) {
    return (
      <main className="game-tv">
        <h1 className="game-tv__title">Tisch beendet</h1>
        <p className="game-tv__hint">
          <Link href="/karten">Neuen Tisch aufmachen</Link>
        </p>
      </main>
    );
  }

  return <SchwimmenTv code={code} initial={schwimmenView(table)} />;
}
