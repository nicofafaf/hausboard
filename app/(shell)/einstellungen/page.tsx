import Link from "next/link";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import DetailPage from "@/components/shell/DetailPage";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import FeedAddress from "@/components/settings/FeedAddress";
import LightToggle from "@/components/ui/LightToggle";
import PushToggle from "@/components/ui/PushToggle";
import { AREA_NAV } from "@/lib/shell/nav";
import { logoutAction } from "@/lib/authActions";
import { requireFamily } from "@/lib/auth";
import { getSetting, listPeople } from "@/lib/repo";
import { WASTE_FEED_TOKEN_KEY } from "@/lib/haushalt/wasteFeed";
import { rotateWasteFeedTokenAction } from "@/lib/haushalt/wasteActions";
import "@/components/settings/codechange.css";
import "./einstellungen.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einstellungen · HausBoard" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const viewer = await requireFamily();
  const params = await searchParams;
  const familyPeople = (await listPeople()).filter(
    (person) => person.active && person.role !== "GUEST",
  );
  const avatarSeed = familyPeople.find((person) => person.id === viewer.personId)?.avatarSeed ?? null;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
  const token = await getSetting(WASTE_FEED_TOKEN_KEY);

  return (
    <DetailPage
      title="Einstellungen"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={AREA_NAV}
      activeHref="/einstellungen"
      back={{ href: "/verwaltung", label: "Einrichten" }}
    >
      <div className="settings">
        <section className="hero">
          <h1 className="hero__title">Dieses Gerät</h1>
          <p className="hero__meta">Licht, Kalender, Figur und dein Code.</p>
        </section>

        {params.ok === "abo" ? (
          <p className="notice" role="status">
            Neuer Kalender-Link erzeugt. Der alte ist ab sofort ungültig.
          </p>
        ) : null}

        <section className="panel">
          <h2 className="panel__title">Licht</h2>
          <p className="panel__meta">Einmal warmes Licht beim Öffnen, am TV ruhig.</p>
          <div className="settings__row">
            <LightToggle />
          </div>
        </section>

        <section className="panel">
          <h2 className="panel__title">Müll im Kalender</h2>
          <p className="panel__meta">Abholtage als Abo, Erinnerung am Vorabend.</p>
          {token ? (
            <>
              <FeedAddress token={token} />
              <div className="settings__row">
                <form action={rotateWasteFeedTokenAction}>
                  <button type="submit" className="btn btn--quiet">
                    Neuen Link erzeugen
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="settings__row">
              <form action={rotateWasteFeedTokenAction}>
                <button type="submit" className="btn">
                  Kalender-Link erzeugen
                </button>
              </form>
            </div>
          )}
        </section>

        {publicKey ? <PushToggle publicKey={publicKey} /> : null}

        <section className="panel">
          <h2 className="panel__title">Figur</h2>
          <p className="panel__meta">Deine Figur am TV und auf dem Spielbrett.</p>
          <div className="settings__person">
            <AvatarPortrait seed={avatarSeed} className="avatar-room__figure" />
            <Link className="btn" href="/figur">
              {avatarSeed ? "Figur ändern" : "Figur gestalten"}
            </Link>
          </div>
          {viewer.role === "ADMIN" ? (
            <ul className="settings__links">
              {familyPeople
                .filter((person) => person.id !== viewer.personId)
                .map((person) => (
                  <li key={person.id}>
                    <Link href={`/figur?person=${person.id}`}>Figur von {person.name}</Link>
                  </li>
                ))}
            </ul>
          ) : null}
        </section>

        <section className="panel" id="dein-code">
          <h2 className="panel__title">Dein Code</h2>
          <p className="panel__meta">
            {viewer.role === "ADMIN"
              ? "Selbst wählen, 4 bis 6 Ziffern."
              : "Selbst wählen, 4 bis 6 Ziffern. Der alte Code bleibt bis zur Änderung gültig."}
          </p>
          <CodeChangeForm
            personId={viewer.personId}
            personName={viewer.name}
            requireOld={viewer.role !== "ADMIN"}
          />
        </section>

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">Familien-Codes</h2>
            <p className="panel__meta">Codes aller Personen ändern, auch ohne alten Code.</p>
            <div className="settings__row">
              <Link className="btn btn--quiet" href="/verwaltung#familien-codes">
                Zu den Personen
              </Link>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <h2 className="panel__title">Konto</h2>
          <p className="panel__meta">Angemeldet als {viewer.name}.</p>
          <div className="settings__row">
            <form action={logoutAction}>
              <button type="submit" className="btn btn--quiet">
                Abmelden
              </button>
            </form>
          </div>
        </section>
      </div>
    </DetailPage>
  );
}
