import { redirect } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { Erfolg, Fehler, Icon, PrimaerKnopf } from "@/components/ui/hb";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { resolveJoinCode } from "@/lib/games/join";
import { getRoom } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

export const metadata = { title: "Beitreten · HausBoard" };

export default async function JoinByCodePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 6);
  const room = code.length === 6 ? getRoom(code) : null;
  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const resolution = resolveJoinCode(code, room, meId);

  if (resolution.kind === "redirect") redirect(resolution.href);

  const unknown = resolution.kind === "unknown";
  const incomplete = resolution.kind === "incomplete";
  const finished = resolution.kind === "finished";
  const full = resolution.kind === "full";
  const running = resolution.kind === "running";

  return (
    <DetailPage
      title="Beitreten"
      context={<p className="stage__day">Spiele</p>}
      nav={viewer.kind === "guest" || (viewer.kind === "family" && viewer.role === "GUEST") ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="hero">
        <p className="eyebrow">Spiele</p>
        <h1 className="hero__title">Mit Code beitreten</h1>
      </section>

      <JoinCodeForm defaultCode={code} autoFocus={Boolean(code)} />

      {unknown ? (
        <Fehler
          title="Code unbekannt."
          text="Prüfe die sechs Ziffern am TV und versuche es nochmal."
          action={<PrimaerKnopf href="/spiele/beitreten">Nochmal</PrimaerKnopf>}
        />
      ) : null}
      {incomplete ? (
        <Fehler
          title="Code unvollständig."
          text="Der Code braucht sechs Ziffern. Gib alle Ziffern vom TV ein."
          action={<PrimaerKnopf href="/spiele/beitreten">Nochmal</PrimaerKnopf>}
        />
      ) : null}
      {finished ? (
        <Erfolg title="Diese Runde ist vorbei." text="Starte im Spiele-Hub eine neue Runde oder gib einen neuen Code ein." />
      ) : null}
      {full ? (
        <Erfolg title="Diese Runde ist voll." text="Frag am TV nach einer neuen Runde." />
      ) : null}
      {running ? (
        <Erfolg title="Diese Runde läuft schon." text="Du kannst erst in der nächsten Lobby mitspielen." />
      ) : null}

    </DetailPage>
  );
}
