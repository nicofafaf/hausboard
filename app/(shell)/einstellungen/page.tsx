import Link from "next/link";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import DetailPage from "@/components/shell/DetailPage";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import PushPrefsForm from "@/components/settings/PushPrefsForm";
import LightToggle from "@/components/ui/LightToggle";
import PushToggle from "@/components/ui/PushToggle";
import { AREA_NAV } from "@/lib/shell/nav";
import { logoutAction, logoutAllAction } from "@/lib/authActions";
import { runBackupAction } from "@/lib/backup/actions";
import {
  backupIsStale,
  backupSizeLabel,
  lastBackupLabel,
} from "@/lib/backup/files";
import { latestBackup } from "@/lib/backup/storage";
import { saveGuestInfoAction } from "@/lib/guest/actions";
import {
  GUEST_INFO_FIELDS,
  GUEST_INFO_KEY,
  parseGuestInfo,
} from "@/lib/guest/info";
import { requireHouseholdPage } from "@/lib/auth";
import { getPushPrefs, getSetting, listPeople } from "@/lib/repo";
import { CALENDAR_TOKEN_KEY } from "@/lib/kalender/config";
import {
  minuteToTime,
  parseTvAnnouncementSettings,
  TV_ANNOUNCEMENTS_KEY,
} from "@/lib/tv/announcements";
import { saveTvAnnouncementsAction } from "@/lib/tv/settingsActions";
import "@/components/settings/codechange.css";
import "./einstellungen.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einstellungen · HausBoard" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string }>;
}) {
  const viewer = await requireHouseholdPage();
  const params = await searchParams;
  const familyPeople = (await listPeople()).filter(
    (person) => person.active && person.role !== "GUEST",
  );
  const avatarSeed = familyPeople.find((person) => person.id === viewer.personId)?.avatarSeed ?? null;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
  const [token, prefs, guestInfoRaw, tvAnnouncementRaw] = await Promise.all([
    getSetting(CALENDAR_TOKEN_KEY),
    getPushPrefs(viewer.personId),
    getSetting(GUEST_INFO_KEY),
    getSetting(TV_ANNOUNCEMENTS_KEY),
  ]);
  const guestInfo = parseGuestInfo(guestInfoRaw);
  const tvAnnouncements = parseTvAnnouncementSettings(tvAnnouncementRaw);
  const latest = viewer.role === "ADMIN" ? await latestBackup() : null;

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
        </section>

        {params.ok === "abo" ? (
          <p className="notice" role="status">
            Neuer Kalender-Link erzeugt. Der alte ist ab sofort ungültig.
          </p>
        ) : null}
        {params.ok === "gast" ? (
          <p className="notice" role="status">
            Haus-Info gespeichert.
          </p>
        ) : null}
        {params.ok === "tv" ? (
          <p className="notice" role="status">
            TV-Ansagen gespeichert.
          </p>
        ) : null}
        {params.fehler === "tv" ? (
          <p className="notice" role="status">
            Bitte „von“ vor „bis“ wählen.
          </p>
        ) : null}
        {params.ok === "sicherung" ? (
          <p className="notice" role="status">
            Sicherung geschrieben.
          </p>
        ) : null}
        {params.fehler === "sicherung" ? (
          <p className="notice" role="status">
            Die Sicherung hat nicht geklappt. Bitte später noch einmal.
          </p>
        ) : null}

        <section className="panel">
          <h2 className="panel__title">Licht</h2>
          <div className="settings__row">
            <LightToggle />
          </div>
        </section>

        <section className="panel">
          <h2 className="panel__title">Kalender</h2>
          <div className="settings__row">
            <Link className="btn" href="/kalender">
              {token ? "Adresse öffnen" : "Adresse erzeugen"}
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="panel__title">Aufs Handy</h2>
          <p className="panel__meta">Teilen → Zum Home-Bildschirm.</p>
        </section>

        {publicKey ? (
          <>
            <PushToggle publicKey={publicKey} />
            <section className="panel">
              <h2 className="panel__title">Was und wann</h2>
              <PushPrefsForm prefs={prefs} />
            </section>
          </>
        ) : null}

        <section className="panel">
          <h2 className="panel__title">Figur</h2>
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
          <CodeChangeForm
            personId={viewer.personId}
            personName={viewer.name}
            requireOld={viewer.role !== "ADMIN"}
          />
        </section>

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">Haus-Info für Gäste</h2>
            <form action={saveGuestInfoAction} className="guest-info-form">
              {GUEST_INFO_FIELDS.map((field) => (
                <label key={field.key} className="shop__field">
                  <span>{field.label}</span>
                  <input
                    className="shop__input"
                    name={field.key}
                    defaultValue={guestInfo[field.key]}
                    maxLength={200}
                  />
                </label>
              ))}
              <button type="submit" className="btn">
                Speichern
              </button>
            </form>
          </section>
        ) : null}

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">TV meldet sich</h2>
            <p className="panel__meta">
              Ruhige Ansage am Fernseher, nur abends. Höchstens zwei pro Abend.
            </p>
            <form action={saveTvAnnouncementsAction} className="tv-announce-form">
              <label className="tv-announce-form__check">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={tvAnnouncements.enabled}
                />
                <span>TV meldet sich</span>
              </label>
              <div className="tv-announce-form__times">
                <label className="shop__field">
                  <span>Von</span>
                  <input
                    className="shop__input"
                    type="time"
                    name="from"
                    defaultValue={minuteToTime(tvAnnouncements.fromMinute)}
                    required
                  />
                </label>
                <label className="shop__field">
                  <span>Bis</span>
                  <input
                    className="shop__input"
                    type="time"
                    name="to"
                    defaultValue={minuteToTime(tvAnnouncements.toMinute)}
                    required
                  />
                </label>
              </div>
              <label className="shop__field">
                <span>Lautstärke {Math.round(tvAnnouncements.volume * 100)} %</span>
                <input
                  type="range"
                  name="volume"
                  min="0"
                  max="100"
                  step="5"
                  defaultValue={Math.round(tvAnnouncements.volume * 100)}
                />
              </label>
              <button type="submit" className="btn">
                Speichern
              </button>
            </form>
          </section>
        ) : null}

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">Familien-Codes</h2>
            <div className="settings__row">
              <Link className="btn btn--quiet" href="/verwaltung#familien-codes">
                Zu den Personen
              </Link>
            </div>
          </section>
        ) : null}

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">Sicherung</h2>
            <p className="settings__lead">
              {latest
                ? `Letzte Sicherung: ${lastBackupLabel(latest.mtime)} · ${backupSizeLabel(latest.size)}`
                : "Noch keine Sicherung."}
            </p>
            {backupIsStale(latest?.mtime ?? null) ? (
              <p className="notice" role="status">
                Die letzte Sicherung ist älter als zwei Tage. Bitte jetzt sichern.
              </p>
            ) : null}
            <div className="settings__row">
              {latest ? (
                <a className="btn" href="/api/sicherung">
                  Sicherung herunterladen
                </a>
              ) : null}
              <form action={runBackupAction}>
                <button type="submit" className="btn btn--quiet">
                  Jetzt sichern
                </button>
              </form>
            </div>
            <p className="settings__lead">
              Jeden Tag um 03:30. Die letzten 14 bleiben, ältere fallen weg.
            </p>
          </section>
        ) : null}

        {viewer.role === "ADMIN" ? (
          <section className="panel">
            <h2 className="panel__title">Papierkorb</h2>
            <p className="settings__lead">
              Gelöschtes bleibt 30 Tage, dann räumt das Haus auf.
            </p>
            <div className="settings__row">
              <Link className="btn btn--quiet" href="/papierkorb">
                Papierkorb öffnen
              </Link>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <h2 className="panel__title">Konto</h2>
          <p className="settings__lead">
            Dieses Gerät bleibt 30 Tage angemeldet. Am Fernseher sind es sechs Monate.
          </p>
          <div className="settings__row">
            <form action={logoutAction}>
              <button type="submit" className="btn btn--quiet">
                Abmelden
              </button>
            </form>
            <form action={logoutAllAction}>
              <button type="submit" className="btn btn--quiet">
                Alle Geräte abmelden
              </button>
            </form>
          </div>
        </section>
      </div>
    </DetailPage>
  );
}
