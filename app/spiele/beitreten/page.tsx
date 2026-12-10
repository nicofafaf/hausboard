import { redirect } from "next/navigation";
import "@/app/(shell)/shell.css";
import DetailPage from "@/components/shell/DetailPage";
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
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  const room = code.length === 4 ? getRoom(code) : null;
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
      nav={viewer.kind === "guest" ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="hero">
        <p className="eyebrow">Spiele</p>
        <h1 className="hero__title">Mit Code beitreten</h1>
        <p className="hero__meta">
          Der Code steht am TV neben dem QR. Vier Ziffern, dann geht es direkt in den Raum.
        </p>
      </section>

      <JoinCodeForm defaultCode={code} autoFocus={Boolean(code)} />

      {unknown ? (
        <p className="notice" role="alert">
          <strong>Code unbekannt.</strong> Prüfe die vier Ziffern am TV.
        </p>
      ) : null}
      {incomplete ? (
        <p className="notice" role="alert">
          Der Code braucht vier Ziffern.
        </p>
      ) : null}
      {finished ? (
        <p className="notice" role="status">
          Diese Runde ist vorbei. Starte im Spiele-Hub eine neue Runde oder gib einen neuen Code
          ein.
        </p>
      ) : null}
      {full ? (
        <p className="notice" role="status">
          Diese Runde ist voll. Frag am TV nach einer neuen Runde.
        </p>
      ) : null}
      {running ? (
        <p className="notice" role="status">
          Diese Runde läuft schon. Du kannst erst in der nächsten Lobby mitspielen.
        </p>
      ) : null}

    </DetailPage>
  );
}
