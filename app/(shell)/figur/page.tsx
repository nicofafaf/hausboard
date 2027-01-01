import { redirect } from "next/navigation";
import "./figur.css";
import "./figur-werkstatt.css";
import FigurWerkstatt from "@/components/figur/FigurWerkstatt";
import DetailPage from "@/components/shell/DetailPage";
import { Erfolg, Fehler, Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { clearAvatarAction } from "@/lib/avatarActions";
import { saveFigurAction, saveGastFigurAction } from "@/lib/figurActions";
import { getViewer } from "@/lib/auth";
import { isHousehold } from "@/lib/access";
import { canEditAvatar, DEFAULT_AVATAR } from "@/lib/avatar";
import { figurAusPerson, parseFigur } from "@/lib/figur";
import { getRoom } from "@/lib/games/runtime";
import { loadPerson } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/** Figur bauen: voll für die Familie, in der laufenden Runde für Gäste. */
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
        {params.gespeichert ? <Erfolg title="Figur gespeichert." /> : null}
        <FigurWerkstatt
          initial={figurAusPerson({
            figurJson: me.figurJson ?? null,
            avatarSeed: me.avatarSeed ?? null,
            bodyStyle: me.avatarStyles?.body,
            hairStyle: me.avatarStyles?.hair,
            beardStyle: me.avatarStyles?.beard,
            browsStyle: me.avatarStyles?.brows,
          })}
          action={saveGastFigurAction}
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

  const own = person.id === viewer.personId;
  const initial = figurAusPerson({
    figurJson: person.figurJson ?? null,
    avatarSeed: person.avatarSeed ?? null,
    bodyStyle: person.bodyStyle,
    hairStyle: person.hairStyle,
    beardStyle: person.beardStyle,
    browsStyle: person.browsStyle,
  });

  return (
    <DetailPage
      title="Figur"
      context={<p className="stage__day">{person.name}</p>}
      nav={navFor(viewer.role)}
      activeHref="/figur"
      back={own ? { href: "/haus", label: "Haus" } : { href: "/verwalten", label: "Einrichten" }}
    >
      {params.gespeichert ? <Erfolg title="Figur gespeichert." /> : null}
      {params.geloescht ? <Erfolg title="Figur entfernt." /> : null}
      {params.fehler ? <Fehler title="Figur nicht gespeichert." text={params.fehler} /> : null}

      {!own ? (
        <p className="figur-hinweis">
          <Icon name="info" size={18} /> Du bearbeitest die Figur von {person.name}.
        </p>
      ) : null}

      <FigurWerkstatt
        initial={parseFigur(initial)}
        initialName={person.name}
        zeigeName
        action={saveFigurAction}
        personId={person.id}
        heading={own ? "Deine Figur" : `Figur von ${person.name}`}
        backHref={own ? "/haus" : "/verwalten"}
      />

      {person.avatarSeed || person.figurJson ? (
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
