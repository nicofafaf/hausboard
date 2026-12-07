import Link from "next/link";
import CardTableTv from "@/components/cards/CardTableTv";
import { getTable } from "@/lib/cards/runtime";
import { tableView } from "@/lib/cards/table";

export const dynamic = "force-dynamic";

/** Öffentliche Anzeige: lesbar ohne Anmeldung, nur der Tisch – keine Hände. */
export default async function CardTableTvPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const table = getTable(code);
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

  return <CardTableTv code={code} initial={tableView(table)} />;
}
