import Link from "next/link";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import PushToggle from "@/components/ui/PushToggle";
import LightToggle from "@/components/ui/LightToggle";
import WasteFeedLink from "@/components/waste/WasteFeedLink";
import FamilyCodesPanel from "@/components/settings/FamilyCodesPanel";
import { requireFamily } from "@/lib/auth";
import { getSetting, listPeople } from "@/lib/repo";
import { WASTE_FEED_TOKEN_KEY } from "@/lib/haushalt/wasteFeed";
import { rotateWasteFeedTokenAction } from "@/lib/haushalt/wasteActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einstellungen · HausBoard" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const viewer = await requireFamily();
  const params = await searchParams;
  const familyPeople = (await listPeople()).filter((person) => person.active && person.role !== "GUEST");
  const avatarSeed = familyPeople.find((person) => person.id === viewer.personId)?.avatarSeed ?? null;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;

  const token = await getSetting(WASTE_FEED_TOKEN_KEY);

  return (
    <DetailPage
      title="Einstellungen"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={AREA_NAV}
      activeHref="/bereich/verwaltung"
      back={{ href: "/bereich/verwaltung", label: "Einrichten" }}
    >
      <section className="hero">
        <p className="eyebrow">Einstellungen · {viewer.name}</p>
        <h1 className="hero__title">Was dieses Gerät tun soll</h1>
        <p className="hero__meta">
          Benachrichtigungen sind freiwillig, gerätebezogen und jederzeit abschaltbar.
        </p>
      </section>

      {params.ok === "abo" ? (
        <p className="notice" role="status">
          Neuer Kalender-Link erzeugt. Der alte ist ab sofort ungültig.
        </p>
      ) : null}

      {publicKey ? <PushToggle publicKey={publicKey} /> : null}

      <section className="panel">
        <h2 className="panel__title">Licht</h2>
        <p className="panel__meta">
          Beim Öffnen zieht ein warmes Licht einmal durchs Haus. Am TV atmet es ruhig.
        </p>
        <LightToggle />
      </section>

      <section className="panel">
        <h2 className="panel__title">Müll im Kalender</h2>
        <p className="panel__meta">
          Abholtage als Abo im Handy-Kalender, mit Erinnerung am Vorabend um 18 Uhr. Der Kalender
          enthält nur Mülltermine – keine Aufgaben und keine privaten Bereiche.
        </p>
        {token ? (
          <>
            <WasteFeedLink token={token} />
            <form action={rotateWasteFeedTokenAction} className="feed__actions">
              <button type="submit" className="btn btn--quiet">
                Neuen Link erzeugen
              </button>
            </form>
            <p className="panel__hint">Ein neuer Link macht den bisherigen sofort ungültig.</p>
          </>
        ) : (
          <>
            <p className="panel__meta">Noch kein Kalender-Abo eingerichtet.</p>
            <form action={rotateWasteFeedTokenAction} className="feed__actions">
              <button type="submit" className="btn">
                Kalender-Link erzeugen
              </button>
            </form>
          </>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">Figur</h2>
        <p className="panel__meta">
          Deine Figur entsteht aus wenigen Auswahlen – Gesicht, Haare, Kleidung. Sie erscheint am TV
          neben deinem Namen und auf dem Spielbrett; ohne Figur steht dort die Initiale.
        </p>
        <div className="avatar-room__me">
          <AvatarPortrait seed={avatarSeed} className="avatar-room__figure" />
          <Link className="btn" href="/figur">
            {avatarSeed ? "Figur ändern" : "Figur gestalten"}
          </Link>
        </div>
        {viewer.role === "ADMIN" ? (
          <p className="panel__hint">
            Als Admin bearbeitest du jede Figur: <Link href="/figur">eigene</Link>
            {familyPeople
              .filter((person) => person.id !== viewer.personId)
              .map((person) => (
                <span key={person.id}>
                  {" · "}
                  <Link href={`/figur?person=${person.id}`}>{person.name}</Link>
                </span>
              ))}
          </p>
        ) : null}
      </section>

      <FamilyCodesPanel role={viewer.role} />

      <section className="panel">
        <h2 className="panel__title">Konto</h2>
        <p className="panel__meta">
          Angemeldet als <strong>{viewer.name}</strong>. Die Familien-Codes und Rollen verwaltet
          nur ein Admin unter „Einrichten“.
        </p>
        <p className="panel__hint">
          Dieses Konto gilt für 90 Tage. Abmelden beendet die Sitzung auf diesem Gerät.
        </p>
      </section>
    </DetailPage>
  );
}
