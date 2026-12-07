import Link from "next/link";
import WeltKeypad from "@/components/welt/WeltKeypad";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WeltJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  const params = await searchParams;
  const family = viewer?.kind === "family";

  return (
    <div className="page welt-joinpage">
      <section className="welt-joinhead">
        <p className="welt-eyebrow">Spielewelt</p>
        <h1 className="welt-joinhead__title">Raumcode eingeben</h1>
        <p className="welt-muted">
          {family
            ? `Angemeldet als ${viewer.name}.`
            : "Ohne Konto dabei – dein Name steht nur am TV dieser Runde."}{" "}
          Der Code steht groß am TV.
        </p>
      </section>

      <WeltKeypad isGuest={!family} error={params.fehler} />

      <p className="welt-hint">
        <Link className="welt-link" href="/bereich/spiele">
          Spiele-Hub
        </Link>
      </p>
    </div>
  );
}
