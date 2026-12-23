import Link from "next/link";
import WeltTv from "@/components/welt/WeltTv";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { getViewer } from "@/lib/auth";
import { publicWelt } from "@/lib/spielewelt/engine";
import { getWeltRoom } from "@/lib/spielewelt/runtime";
import { weltOpenAction } from "@/lib/weltActions";

export const dynamic = "force-dynamic";

/** Die Bühne. Am TV geöffnet, ohne Anmeldung lesbar – nur der Spielstand. */
export default async function WeltPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  const room = code.length === 4 ? getWeltRoom(code) : null;

  if (room) {
    const myId = viewer?.kind === "family" ? `p:${viewer.personId}` : null;
    return (
      <WeltTv
        code={room.code}
        initial={publicWelt(room, "tv", Date.now())}
        canForceStart={myId !== null && room.hostId === myId}
      />
    );
  }

  const guest = viewer?.kind === "guest";

  return (
    <main className="welt-tv welt-tv--closed">
      <div className="welt-tv__spots" aria-hidden />
      <header className="welt-tv__head">
        <p className="welt-tv__brand">Spielewelt · Blitzduell</p>
        <p className="welt-tv__latency">2–8 Spieler · eine Serie</p>
      </header>
      <section className="welt-stage welt-stage--center">
        <p className="welt-eyebrow">{code.length === 4 ? "Bühne geschlossen" : "Bühne"}</p>
        <h1 className="welt-title">
          <Icon name="globe" size={32} />
          {code.length === 4 ? "Diese Runde gibt es nicht mehr." : "Spielewelt"}
        </h1>
        <p className="welt-lead">
          {code.length === 4
            ? "Räume verschwinden nach zwei Stunden. Öffne eine neue Bühne – der Code steht dann groß hier."
            : "Ein Fernseher, viele Handys, ein Reiz. Öffne die Bühne, und der Raumcode erscheint groß."}
        </p>

        {viewer === null ? (
          <p className="welt-hint">
            <SekundaerKnopf href="/" className="welt-link">
          Anmelden
        </SekundaerKnopf>{" "}
            – oder als Gast anmelden.
          </p>
        ) : guest ? (
          <p className="welt-hint">
            Gäste spielen mit. Eine Bühne eröffnet die Familie am Haushaltsgerät.
          </p>
        ) : (
          <form action={weltOpenAction}>
            <PrimaerKnopf type="submit" className="welt-btn welt-btn--go">
              Bühne öffnen
            </PrimaerKnopf>
          </form>
        )}

        <p className="welt-hint">
          Mitspielen am Handy: <strong>/spiele/welt/beitreten</strong>
        </p>
        <SekundaerKnopf href="/bereich/spiele" className="welt-link">
          Spiele-Hub
        </SekundaerKnopf>
      </section>
    </main>
  );
}
