import Link from "next/link";
import type { Metadata } from "next";
import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { createFamiliePartyAction } from "@/lib/gameActions";
import { BrandLockup } from "@/components/brand";
import FpFigur from "@/components/familieparty/FpFigur";
import { getViewer } from "@/lib/auth";
import { getRoom, runningRooms } from "@/lib/games/runtime";
import { familyMinigameCatalog } from "@/lib/familieparty/minigames/framework";
import { brettTiles } from "@/lib/familieparty/brettTiles";
import { AREA_NAV } from "@/lib/shell/nav";
import "./brett.css";
import "@/app/handy-welle5.css";
import "@/app/handy-welle6.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiele · FamilieParty · HausBoard" };

/** Spiele als klare Kacheln: FamilieParty, Übungsrunde, Sofortspiel, Wo liegt was?. */
export default async function FamiliePartyBrettPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const mine =
    runningRooms(Date.now(), "familieparty")
      .map((entry) => getRoom(entry.code))
      .find((room) => room?.players.some((player) => player.id === meId)) ?? null;

  const tiles = brettTiles({
    running: mine ? { code: mine.code, round: mine.round, phase: mine.phase } : null,
    minigameCount: familyMinigameCatalog().length,
  });

  return (
    <DetailPage
      title="Spiele"
      context={<p className="stage__day">FamilieParty</p>}
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="brett" aria-labelledby="brett-title">
        <BrandLockup className="brett__brand" markSize={22} wordVariant="muted" />
        <div className="fp-figurenleiste" aria-label="Figuren in FamilieParty">
          {[["Nico", "figur-nico"], ["Selina", "figur-selina"], ["Lukas", "figur-lukas"]].map(([name, seed]) => (
            <span key={name} className="fp-figurenleiste__eintrag">
              <FpFigur name={name} seed={seed} size={34} />
              <span>{name}</span>
            </span>
          ))}
        </div>
        <h1 className="brett__title" id="brett-title">
          FamilieParty
        </h1>
        <div className="brett__grid">
          {tiles.map((tile) => (
            <article key={tile.id} className="brett__tile" data-tile={tile.id}>
              <div className="brett__copy">
                <h2 className="brett__name">{tile.name}</h2>
                <p className="brett__state">{tile.state}</p>
              </div>
              <div className="brett__action">
                {tile.href ? (
                  <Link className="brett__btn" href={tile.href}>
                    {tile.action}
                  </Link>
                ) : (
                  <form action={createFamiliePartyAction}>
                    <input type="hidden" name="mode" value="family" />
                    <input type="hidden" name="duration" value="20" />
                    <input type="hidden" name="players" value="4" />
                    <button className="brett__btn" type="submit">
                      {tile.action}
                    </button>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </DetailPage>
  );
}
