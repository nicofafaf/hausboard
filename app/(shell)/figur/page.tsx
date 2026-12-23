import Link from "next/link";
import { redirect } from "next/navigation";
import "./figur.css";
import AvatarEditor from "@/components/avatar/AvatarEditor";
import DetailPage from "@/components/shell/DetailPage";
import { Erfolg, Fehler, Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { clearAvatarAction, saveAvatarAction, saveGuestAvatarAction } from "@/lib/avatarActions";
import { getViewer } from "@/lib/auth";
import { isHousehold } from "@/lib/access";
import { canEditAvatar, DEFAULT_AVATAR, parseAvatarSeed } from "@/lib/avatar";
import { EDITOR_STEPS, GUEST_EDITOR_STEPS } from "@/lib/avatarEditor";
import { resolveStyles } from "@/lib/characters/assets";
import { getRoom } from "@/lib/games/runtime";
import { loadPerson } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/** Figur bauen: voll für die Familie, in vier Schritten für Gäste. */
export default async function FigurPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; code?: string; gespeichert?: string; geloescht?: string; fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/?weiter=/figur");
  if (viewer.kind === "family" && !isHousehold(viewer)) redirect("/");

  const params = await searchParams;

  if (viewer.kind === "guest") {
    const code = (params.code ?? "").replace(/\D/g, "").slice(0, 6);
    const room = code ? getRoom(code) : null;
    const me = room?.players.find((player) => player.id === `g:${viewer.sessionId}`) ?? null;

    if (!room || !me) {
      return (
        <DetailPage
          title="Figur"
          icon="user"
          nav={navFor(viewer.role)}
          activeHref="/figur"
          back={{ href: "/bereich/spiele", label: "Spiele" }}
        >
          <section className="hero">
            <p className="eyebrow">Figur</p>
            <h1 className="hero__title">Erst mitspielen, dann Figur</h1>
            <p className="hero__meta">
              Die Gastfigur gehört zu einer laufenden Runde und gilt nur für diesen Abend.
            </p>
          </section>
          <p>
            <PrimaerKnopf href="/bereich/spiele">
              <Icon name="gamepad" size={18} /> Zum Spiele-Hub
            </PrimaerKnopf>
          </p>
        </DetailPage>
      );
    }

    return (
      <DetailPage
        title="Figur"
        icon="user"
        context={<p className="stage__day">{me.name}</p>}
        nav={navFor(viewer.role)}
        activeHref="/figur"
        back={{ href: `/spiele/${room.game}/${code}`, label: "Spiele" }}
      >
        <AvatarEditor
          initialAvatar={parseAvatarSeed(me.avatarSeed) ?? DEFAULT_AVATAR}
          initialStyles={resolveStyles(me.avatarStyles ?? null, me.avatarSeed)}
          steps={GUEST_EDITOR_STEPS}
          action={saveGuestAvatarAction}
          code={code}
          heading={`Figur für ${me.name}`}
          backHref={`/spiele/${room.game}/${code}`}
        />
      </DetailPage>
    );
  }

  const targetId = viewer.role === "ADMIN" && params.person ? params.person : viewer.personId;
  if (!canEditAvatar({ personId: viewer.personId, role: viewer.role }, targetId)) {
    redirect("/figur");
  }

  const person = await loadPerson(targetId);
  if (!person) redirect("/figur");

  const stored = parseAvatarSeed(person.avatarSeed);
  const own = person.id === viewer.personId;

  return (
    <DetailPage
      title="Figur"
      context={<p className="stage__day">{person.name}</p>}
      nav={navFor(viewer.role)}
      activeHref="/figur"
      back={own ? { href: "/haus", label: "Haus" } : { href: "/verwaltung", label: "Einrichten" }}
    >
      {params.gespeichert ? <Erfolg title="Figur gespeichert." /> : null}
      {params.geloescht ? <Erfolg title="Figur entfernt." /> : null}
      {params.fehler ? <Fehler title="Figur nicht gespeichert." text={params.fehler} /> : null}

      {!own ? (
        <p className="figur-hinweis">
          <Icon name="info" size={18} /> Du bearbeitest die Figur von {person.name}.
        </p>
      ) : null}

      <AvatarEditor
        initialAvatar={stored}
        initialName={person.name}
        initialStyles={resolveStyles(
          {
            body: person.bodyStyle,
            hair: person.hairStyle,
            beard: person.beardStyle,
            brows: person.browsStyle,
          },
          person.avatarSeed,
        )}
        steps={EDITOR_STEPS}
        action={saveAvatarAction}
        personId={person.id}
        heading={own ? "Deine Figur" : `Figur von ${person.name}`}
        backHref={own ? "/haus" : "/verwaltung"}
      />

      {person.avatarSeed ? (
        <form action={clearAvatarAction} className="figur-reset">
          <input type="hidden" name="person" value={person.id} />
          <SekundaerKnopf type="submit">
            <Icon name="trash" size={18} /> Figur entfernen
          </SekundaerKnopf>
        </form>
      ) : null}
    </DetailPage>
  );
}
