import Link from "next/link";
import { redirect } from "next/navigation";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { roomGame } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

export default async function JoinByCodePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  const game = code.length === 4 ? roomGame(code) : null;

  if (game) redirect(`/spiele/${game}/${code}`);

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Spiele</p>
        <h1 className="hero__title">Raum nicht gefunden</h1>
        <p className="hero__meta">
          Der Code <strong>{code || "–"}</strong> gehört zu keiner laufenden Runde. Räume
          verschwinden nach zwei Stunden ohne Aktivität.
        </p>
      </section>
      <p>
        <Link className="btn" href="/bereich/spiele">
          Zurück zum Spiele-Hub
        </Link>
      </p>
    </div>
  );
}
