import Link from "next/link";
import { redirect } from "next/navigation";
import AvatarEditor from "@/components/avatar/AvatarEditor";
import DetailPage from "@/components/shell/DetailPage";
import { clearAvatarAction, saveAvatarAction, saveGuestAvatarAction } from "@/lib/avatarActions";
import { getViewer } from "@/lib/auth";
import { canEditAvatar, DEFAULT_AVATAR, parseAvatarSeed } from "@/lib/avatar";
import { EDITOR_STEPS, GUEST_EDITOR_STEPS } from "@/lib/avatarEditor";
import { resolveStyles } from "@/lib/characters/assets";
import { getRoom } from "@/lib/games/runtime";
import { loadPerson } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/** Figur bauen: voll für die Familie, in vier Schritten für Gäste. */
export default async function FigurPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; code?: string; gespeichert?: string; geloescht?: string; fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/?weiter=/figur");

  const params = await searchParams;

  if (viewer.kind === "guest") {
    const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
    const room = code ? getRoom(code) : null;
    const me = room?.players.find((player) => player.id === `g:${viewer.sessionId}`) ?? null;

    if (!room || !me) {
      return (
        <DetailPage
          title="Figur"
          nav={AREA_NAV}
          activeHref="/bereich/charaktere"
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
            <Link className="btn" href="/bereich/spiele">
              Zum Spiele-Hub
            </Link>
          </p>
        </DetailPage>
      );
    }

    return (
      <DetailPage
        title="Figur"
        context={<p className="stage__day">{me.name}</p>}
        nav={AREA_NAV}
        activeHref="/bereich/charaktere"
        back={{ href: `/spiele/${room.game}/${code}`, label: "Spiele" }}
      >
        <AvatarEditor
          initialAvatar={parseAvatarSeed(me.avatarSeed) ?? DEFAULT_AVATAR}
          initialStyles={resolveStyles(me.avatarStyles ?? null, me.avatarSeed)}
          steps={GUEST_EDITOR_STEPS}
          action={saveGuestAvatarAction}
          code={code}
          heading={`Figur für ${me.name}`}
          note={`${GUEST_EDITOR_STEPS.length} Schritte, gilt für den Abend. Der Gastgeber sieht sie am TV.`}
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
      nav={AREA_NAV}
      activeHref="/bereich/charaktere"
      back={{ href: "/einstellungen", label: "Einrichten" }}
    >
      {params.gespeichert ? (
        <p className="notice" role="status" aria-live="polite">
          Figur gespeichert. Am TV und in der Hausansicht ist sie sofort zu sehen.
        </p>
      ) : null}
      {params.geloescht ? (
        <p className="notice" role="status" aria-live="polite">
          Figur entfernt – es gilt wieder die Initiale.
        </p>
      ) : null}
      {params.fehler ? (
        <p className="notice notice--warn" role="alert">
          {params.fehler}
        </p>
      ) : null}

      {!own ? (
        <p className="notice" role="note">
          Du bearbeitest als Admin die Figur von {person.name}. Gespeichert wird nur diese
          Person – deine eigene Figur bleibt unverändert.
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
        note={`${EDITOR_STEPS.length} Schritte, jederzeit unterbrechbar. Die Hauptvorschau ist das echte 3D-Modell; nur Hose und Schuhe zeigen bewusst 2D.`}
        backHref={own ? "/haus" : "/bereich/charaktere"}
      />

      {person.avatarSeed ? (
        <form action={clearAvatarAction} className="figur-reset">
          <input type="hidden" name="person" value={person.id} />
          <button type="submit" className="btn btn--quiet">
            Figur entfernen
          </button>
        </form>
      ) : null}
    </DetailPage>
  );
}
