import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvFamiliePartyStart, { type FamiliePartyKarte } from "@/components/tv/TvFamiliePartyStart";
import TvFamiliePartyStage from "@/components/tv/TvFamiliePartyStage";
import FamiliePartyTv from "@/components/familieparty/FamiliePartyTv";
import { FAMILIEPARTY_TEST_ZUSTAENDE, familiepartyTestSicht, type FamiliePartyTestZustand } from "@/lib/test/familieparty";
import { getRoom } from "@/lib/games/runtime";
import { publicRoom } from "@/lib/games/engine";
import { creditPartyTaler } from "@/lib/familieparty/taler";
import { brettTiles } from "@/lib/familieparty/brettTiles";
import { familyMinigameCatalog } from "@/lib/familieparty/minigames/framework";
import { ladeAlbum } from "@/lib/spiele/album";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer, getViewer } from "@/lib/auth";
import { currentLobby } from "@/lib/lobby/service";
import { serverS } from "@/lib/i18n/seite";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "FamilieParty · TV · HausBoard" };

/**
 * FamilieParty am TV: laufende Runde als Bühne, sonst Keyart. Die Partie
 * beginnt über die neue Lobby (/tv/lobby?kind=spiel): Code und QR stehen dort,
 * die Personen treten am Handy bei. Eine offene Lobby führt zum Lobby-Bildschirm.
 */
export default async function TvFamiliePartyPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; debug?: string; test_dialog?: string | string[] | string[][] }>;
}) {
  const tvViewer = await getTvPageViewer();
  if (!tvViewer) redirect("/tv");
  if (!canSeeTv(tvViewer)) forbidden();

  const { s } = await serverS();
  const params = await searchParams;
  // W10 P1: Nur mit Prüfflag (HAUSBOARD_TEST_DIALOGE=1) zeigt der TV die Bühne
  // (Start, Einstellungen, Einzelspiel) auch ohne laufende Partie für den Sprachscan.
  if (testDialogAus(params.test_dialog, ["familieparty-tv"])) {
    return (
      <TvFamiliePartyStage
        viewerName={null}
        viewerGuest={false}
        viewerId={null}
        view="tv"
        initialCode={null}
        initialRoom={null}
      />
    );
  }
  // W11 P1: Nur mit Prüfflag zeigt der TV echte laufende und tiefe Spielzustände
  // (Wurf, Gabelung, Zoll, Duell, Finale, Ergebnis, Minispiel) für den Sprachscan.
  const testZustand = testDialogAus(
    params.test_dialog,
    FAMILIEPARTY_TEST_ZUSTAENDE.map((z) => `familieparty-${z}`),
  );
  if (testZustand) {
    const zustand = testZustand.replace(/^familieparty-/, "") as FamiliePartyTestZustand;
    const sicht = familiepartyTestSicht(zustand, "tv");
    // W13 P3: ?brett=2d/3d gilt nur im Prüfserver (HAUSBOARD_TEST_DIALOGE=1).
    const testModus = process.env.HAUSBOARD_TEST_DIALOGE === "1";
    return <FamiliePartyTv code={sicht.code} initial={sicht.room} testModus={testModus} />;
  }
  const requested = (params.code ?? "").replace(/\D/g, "").slice(0, 6);
  const requestedRoom = requested ? getRoom(requested) : null;

  if (requestedRoom && requestedRoom.game === "familieparty") {
    // Offene FamilienParty-Lobby: der Lobby-Bildschirm zeigt Code, QR und Geräte.
    if (requestedRoom.phase === "lobby" && !requestedRoom.finished) {
      redirect("/tv/lobby?kind=spiel");
    }
    await creditPartyTaler(requestedRoom);
    const viewer = await getViewer();
    return (
      <TvFamiliePartyStage
        viewerName={viewer ? (viewer.kind === "family" ? viewer.name : s("Gast")) : null}
        viewerGuest={viewer?.kind === "guest"}
        viewerId={viewer && viewer.kind === "family" ? `p:${viewer.personId}` : null}
        view="tv"
        initialCode={requestedRoom.code}
        initialRoom={publicRoom(requestedRoom, "tv")}
      />
    );
  }

  // Neue Lobby: offene FamilienParty-Runde des TVs führt zur Lobby, eine
  // laufende Runde direkt auf die Bühne.
  const lobby = currentLobby(tvViewer.personId);
  if (lobby && lobby.kind === "spiel" && lobby.game) {
    if (lobby.game.phase === "lobby") redirect("/tv/lobby?kind=spiel");
    if (lobby.game.phase !== "ergebnis") redirect(`/tv/familieparty?code=${lobby.game.code}`);
  }

  const tiles = brettTiles({ running: null, minigameCount: familyMinigameCatalog().length });
  const hrefs: Record<string, string> = {
    partie: "/tv/lobby?kind=spiel",
    uebung: "/familieparty#fp-uebung",
    sofort: "/familieparty/spiel/sofort",
    wo: "/wo-liegt-was",
  };
  const karten: FamiliePartyKarte[] = tiles.map((tile) => ({
    slug: tile.id,
    titel: s(tile.name),
    zustand:
      tile.id === "partie"
        ? s("Lobby öffnen · Code und QR am TV")
        : tile.id === "uebung"
          ? s("{n} Minispiele · 20 Minuten · ohne Einsatz", { n: familyMinigameCatalog().length })
          : tile.id === "sofort"
            ? s("Ein Minispiel · ohne Brett und ohne Taler")
            : s("Einzelspiel · ohne Raum und Code"),
    href: hrefs[tile.id] ?? "/tv/lobby?kind=spiel",
    symbol: tile.id,
  }));

  // Album-Überblick ohne Scrollen: je Person mit Karten „X von 30 Karten“.
  let albumZeile = "";
  try {
    const stand = await ladeAlbum();
    const mitKarten = stand.personen.filter((person) => person.anzahl > 0);
    if (mitKarten.length > 0) {
      albumZeile = s("Album: {x}", { x: mitKarten
        .map((person) => s("{name} {a} von {b}", { name: person.personName, a: person.anzahl, b: stand.gesamt }))
        .join(" · ") });
    }
  } catch {
    albumZeile = "";
  }

  return (
    <>
      <TvPagePresence stage="spiele" title="FamilieParty" hint={s("Lobby öffnen")} />
      <TvFamiliePartyStart
        titel="FamilieParty"
        status={albumZeile || s("Neue Partie über die Lobby öffnen.")}
        feld={s("Neue Lobby")}
        karten={karten}
      />
    </>
  );
}
