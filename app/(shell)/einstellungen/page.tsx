import Link from "next/link";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import AutoSaveForm from "@/components/settings/AutoSaveForm";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import FoodChipInput from "@/components/settings/FoodChipInput";
import DisplaySync from "@/components/settings/DisplaySync";
import PasskeySettings from "@/components/settings/PasskeySettings";
import DetailPage from "@/components/shell/DetailPage";
import PushToggle from "@/components/ui/PushToggle";
import PushTriggerForm from "@/components/settings/PushTriggerForm";
import { logoutAction, logoutAllAction } from "@/lib/authActions";
import { requireHouseholdPage } from "@/lib/auth";
import { residents } from "@/lib/haushalt/residents";
import { backupDateLabel, backupSizeLabel } from "@/lib/backup/files";
import { runBackupAction } from "@/lib/backup/actions";
import { listBackupEntries } from "@/lib/backup/storage";
import { GUEST_INFO_FIELDS, GUEST_INFO_KEY, parseGuestInfo } from "@/lib/guest/info";
import { saveGuestInfoAction } from "@/lib/guest/actions";
import { listOwnPasskeys, listOwnSessions, securityPhraseStatus } from "@/lib/security/store";
import SecurityGate from "@/components/settings/SecurityGate";
import { isSecurityUnlocked } from "@/lib/security/phrase";
import { CALENDAR_TOKEN_KEY } from "@/lib/kalender/config";
import { getVapidConfig } from "@/lib/push/config";
import { DEFAULT_PUSH_PREFS } from "@/lib/push/prefs";
import { getPushPrefs, getSetting, listPeople, listSpecialDays } from "@/lib/repo";
import {
  BOX_SETTINGS_KEY,
  DISPLAY_SETTINGS_KEY,
  HOUSEHOLD_SETTINGS_KEY,
  PERSON_COLORS,
  PERSON_PROFILE_SETTINGS_KEY,
  WEEK_PACK_SIZE,
  parseBoxSettings,
  parseDisplaySettings,
  parseHouseholdSettings,
  parsePersonProfiles,
} from "@/lib/settings/model";
import {
  saveBoxSettingsAction,
  saveDisplaySettingsAction,
  saveHouseholdSettingsAction,
  saveNotificationSettingsAction,
  savePersonSettingsAction,
  restoreBackupAction,
} from "@/lib/settings/actions";
import {
  minuteToTime,
  parseTvAnnouncementSettings,
  TV_ANNOUNCEMENTS_KEY,
} from "@/lib/tv/announcements";
import { AREA_NAV } from "@/lib/shell/nav";
import "@/components/settings/codechange.css";
import "./einstellungen.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einstellungen · HausBoard" };

function birthdayLabel(day: number, month: number, year: number | null): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(day)}.${pad(month)}.${year ?? ""}`;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string }>;
}) {
  const viewer = await requireHouseholdPage();
  const params = await searchParams;
  const people = residents(await listPeople());
  const avatarSeed =
    people.find((person) => person.id === viewer.personId)?.avatarSeed ?? null;
  // Schlüssel kommen nur aus der Umgebung; ohne Werte bleibt Push still.
  const publicKey = (await getVapidConfig())?.publicKey ?? null;
  const editable = viewer.role === "ADMIN";

  const [
    householdRaw,
    profilesRaw,
    boxesRaw,
    displayRaw,
    guestInfoRaw,
    tvRaw,
    token,
    specialDays,
    prefs,
    backups,
    passkeys,
    devices,
    phraseStatus,
    securityUnlocked,
  ] = await Promise.all([
    getSetting(HOUSEHOLD_SETTINGS_KEY),
    getSetting(PERSON_PROFILE_SETTINGS_KEY),
    getSetting(BOX_SETTINGS_KEY),
    getSetting(DISPLAY_SETTINGS_KEY),
    getSetting(GUEST_INFO_KEY),
    getSetting(TV_ANNOUNCEMENTS_KEY),
    getSetting(CALENDAR_TOKEN_KEY),
    listSpecialDays(),
    Promise.all(people.map((person) => getPushPrefs(person.id))),
    viewer.role === "ADMIN" ? listBackupEntries() : Promise.resolve([]),
    listOwnPasskeys(viewer.personId),
    listOwnSessions(viewer.personId),
    securityPhraseStatus(viewer.personId),
    isSecurityUnlocked(viewer.personId),
  ]);

  const household = parseHouseholdSettings(householdRaw);
  const profiles = parsePersonProfiles(profilesRaw);
  const boxes = parseBoxSettings(boxesRaw);
  const display = parseDisplaySettings(displayRaw);
  const guestInfo = parseGuestInfo(guestInfoRaw);
  const tv = parseTvAnnouncementSettings(tvRaw);
  const birthdayByPerson = new Map(
    specialDays
      .filter((entry) => entry.kind === "BIRTHDAY" && entry.personId)
      .map((entry) => [entry.personId as string, entry]),
  );
  const all = (field: "tasks" | "waste" | "mealPack" | "shoppingDone" | "confirm") =>
    prefs.length === 0 || prefs.every((entry) => entry[field]);
  const viewerIndex = people.findIndex((person) => person.id === viewer.personId);
  const viewerPrefs = prefs[viewerIndex] ?? DEFAULT_PUSH_PREFS;

  return (
    <DetailPage
      title="Einstellungen"
      icon="settings"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={AREA_NAV}
      activeHref="/einstellungen"
      back={{ href: "/" }}
      action={<Link href="/verwaltung">Einrichten</Link>}
    >
      <div className="settings">
        <nav className="settings-jump" aria-label="Sprungleiste Einstellungen">
          <Link className="settings-jump__primary" href="/verwaltung">
            Einrichten
          </Link>
          <a href="#settings-haushalt">Haushalt</a>
          <a href="#settings-personen">Personen</a>
          <a href="#settings-benachrichtigungen">Benachrichtigungen</a>
          <a href="#settings-kisten">Kisten und Essen</a>
          <a href="#settings-anzeige">Anzeige</a>
          <a href="#settings-daten">Daten</a>
        </nav>
        {params.ok === "sicherung" ? (
          <p className="notice" role="status">
            Sicherung geschrieben.
          </p>
        ) : null}
        {params.ok === "wiederhergestellt" ? (
          <p className="notice" role="status">
            Sicherung wiederhergestellt.
          </p>
        ) : null}
        {params.ok === "gast" ? (
          <p className="notice" role="status">
            Haus-Info gespeichert.
          </p>
        ) : null}
        {params.fehler === "wiederherstellen" ? (
          <p className="notice" role="alert">
            Die Sicherung konnte nicht wiederhergestellt werden.
          </p>
        ) : null}

        <section id="settings-haushalt" className="panel settings-card" aria-labelledby="household-title">
          <h2 className="panel__title" id="household-title">
            Haushalt
          </h2>
          <AutoSaveForm
            action={saveHouseholdSettingsAction}
            className="settings-form settings-form--household"
            label="Haushalt"
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-field">
                <span>Name</span>
                <input name="name" defaultValue={household.name} maxLength={80} />
              </label>
              <label className="settings-field settings-field--wide">
                <span>Adresse</span>
                <input name="address" defaultValue={household.address} maxLength={160} />
              </label>
              <label className="settings-field">
                <span>Müllabfuhr</span>
                <input name="waste" defaultValue={household.waste} maxLength={120} />
              </label>
              <label className="settings-field">
                <span>Zeitzone</span>
                <select name="timeZone" defaultValue={household.timeZone}>
                  <option value="Europe/Berlin">Europe/Berlin</option>
                  <option value="Europe/Vienna">Europe/Vienna</option>
                  <option value="Europe/Zurich">Europe/Zurich</option>
                </select>
              </label>
            </fieldset>
          </AutoSaveForm>
          <div className="settings-links">
            <Link href="/muell">Müllplan</Link>
            <Link href="/kalender">{token ? "Kalender-Adresse" : "Kalender-Adresse erzeugen"}</Link>
            {editable ? (
              <details className="settings-details">
                <summary>Haus-Info für Gäste</summary>
                <form action={saveGuestInfoAction} className="settings-guest">
                  {GUEST_INFO_FIELDS.map((field) => (
                    <label key={field.key} className="settings-field">
                      <span>{field.label}</span>
                      <input
                        name={field.key}
                        defaultValue={guestInfo[field.key]}
                        maxLength={200}
                      />
                    </label>
                  ))}
                  <button type="submit" className="btn btn--quiet">
                    Speichern
                  </button>
                </form>
              </details>
            ) : null}
          </div>
        </section>

        <section id="settings-personen" className="panel settings-card" aria-labelledby="people-title">
          <h2 className="panel__title" id="people-title">
            Personen
          </h2>
          <div className="settings-people">
            {people.map((person, index) => {
              const profile = profiles[person.id] ?? {
                color: PERSON_COLORS[index % PERSON_COLORS.length],
                dislikes: "",
                allergies: "",
              };
              const birthday = birthdayByPerson.get(person.id);
              return (
                <AutoSaveForm
                  key={person.id}
                  action={savePersonSettingsAction}
                  className="settings-person"
                  label={`Person ${person.name}`}
                >
                  <input type="hidden" name="personId" value={person.id} />
                  <div className="settings-person__head">
                    <AvatarPortrait seed={person.avatarSeed} className="settings-person__face" />
                    <strong>{person.name}</strong>
                  </div>
                  <fieldset className="settings-fieldset" disabled={!editable}>
                    <label className="settings-field">
                      <span>Rolle</span>
                      <select name="role" defaultValue={person.role}>
                        <option value="ADMIN">Admin</option>
                        <option value="FAMILY">Familie</option>
                        <option value="FRIEND">Freund</option>
                        <option value="TV">TV</option>
                      </select>
                    </label>
                    <label className="settings-field">
                      <span>Farbe</span>
                      <input type="color" name="color" defaultValue={profile.color} />
                    </label>
                    <label className="settings-field">
                      <span>Geburtstag</span>
                      <input
                        name="birthday"
                        defaultValue={
                          birthday ? birthdayLabel(birthday.day, birthday.month, birthday.year) : ""
                        }
                        placeholder="TT.MM.JJJJ"
                        inputMode="numeric"
                        maxLength={10}
                      />
                    </label>
                    <FoodChipInput
                      personId={person.id}
                      kind="dislikes"
                      label="Abneigungen"
                      initial={
                        person.dislikes.length > 0
                          ? person.dislikes
                          : profile.dislikes.split(/[,;]/).map((entry) => entry.trim()).filter(Boolean)
                      }
                      placeholder="Zutat, z. B. Pilze"
                    />
                    <FoodChipInput
                      personId={person.id}
                      kind="allergies"
                      label="Allergien"
                      initial={
                        person.allergies.length > 0
                          ? person.allergies
                          : profile.allergies.split(/[,;]/).map((entry) => entry.trim()).filter(Boolean)
                      }
                      placeholder="Zutat, z. B. Nüsse"
                    />
                    <button type="submit" className="btn btn--quiet settings-person__save">
                      Allergien und Abneigungen speichern
                    </button>
                    <label className="settings-check">
                      <input
                        type="checkbox"
                        name="notifications"
                        defaultChecked={person.getsReminders}
                      />
                      <span>Benachrichtigungen</span>
                    </label>
                  </fieldset>
                </AutoSaveForm>
              );
            })}
          </div>
          {editable && phraseStatus.hasPhrase && !securityUnlocked ? (
            <SecurityGate compact />
          ) : null}
          <PasskeySettings
            personName={viewer.name}
            passkeys={passkeys.map((passkey) => ({
              id: passkey.id,
              label: passkey.label,
              createdAt: passkey.createdAt.toISOString(),
              lastUsedAt: passkey.lastUsedAt?.toISOString() ?? null,
            }))}
            devices={devices.map((device) => ({
              id: device.id,
              deviceName: device.deviceName,
              lastUsedAt: device.lastUsedAt.toISOString(),
              remembered: device.remembered,
            }))}
            hasPhrase={phraseStatus.hasPhrase}
            phraseSetAt={phraseStatus.setAt?.toISOString() ?? null}
          />
          <div className="settings-links">
            <Link href="/figur">Figur ändern</Link>
            <details className="settings-details">
              <summary>Dein Code</summary>
              <CodeChangeForm
                personId={viewer.personId}
                personName={viewer.name}
                requireOld={viewer.role !== "ADMIN"}
              />
            </details>
          </div>
        </section>

        <section id="settings-benachrichtigungen" className="panel settings-card" aria-labelledby="push-title">
          <h2 className="panel__title" id="push-title">
            Benachrichtigungen
          </h2>
          <PushToggle publicKey={publicKey} />
          <PushTriggerForm prefs={viewerPrefs} />
        </section>

        <section className="panel settings-card" aria-labelledby="notifications-title">
          <h2 className="panel__title" id="notifications-title">
            Benachrichtigungen für alle
          </h2>
          <AutoSaveForm
            action={saveNotificationSettingsAction}
            className="settings-form settings-form--wide"
            label="Benachrichtigungen"
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-check">
                <input type="checkbox" name="mealPack" defaultChecked={all("mealPack")} />
                <span>Essenspack Montag</span>
              </label>
              <label className="settings-check">
                <input
                  type="checkbox"
                  name="shoppingDone"
                  defaultChecked={all("shoppingDone")}
                />
                <span>Einkaufsliste fertig</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="waste" defaultChecked={all("waste")} />
                <span>Müll am Vorabend</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="tasks" defaultChecked={all("tasks")} />
                <span>Offene Aufgaben am Abend</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="tv" defaultChecked={tv.enabled} />
                <span>TV-Ansagen</span>
              </label>
              <label className="settings-field">
                <span>TV von</span>
                <input type="time" name="tvFrom" defaultValue={minuteToTime(tv.fromMinute)} />
              </label>
              <label className="settings-field">
                <span>TV bis</span>
                <input type="time" name="tvTo" defaultValue={minuteToTime(tv.toMinute)} />
              </label>
              <label className="settings-field">
                <span>TV-Lautstärke {Math.round(tv.volume * 100)} %</span>
                <input
                  type="range"
                  name="tvVolume"
                  min="0"
                  max="100"
                  step="5"
                  defaultValue={Math.round(tv.volume * 100)}
                />
              </label>
            </fieldset>
          </AutoSaveForm>
        </section>

        <section id="settings-kisten" className="panel settings-card" aria-labelledby="boxes-title">
          <h2 className="panel__title" id="boxes-title">
            Kisten und Essen
          </h2>
          <AutoSaveForm
            action={saveBoxSettingsAction}
            className="settings-form"
            label="Kisten und Essen"
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <div className="settings-static">
                <span>Züge pro Woche</span>
                <strong>{WEEK_PACK_SIZE}</strong>
              </div>
              <div className="settings-static">
                <span>Alltagskiste</span>
                <strong>Gratis</strong>
              </div>
              <label className="settings-field">
                <span>Feierabendkiste (€)</span>
                <input
                  type="number"
                  name="eveningPrice"
                  min="0"
                  step="0.01"
                  defaultValue={(boxes.eveningPriceCents / 100).toFixed(2)}
                />
              </label>
              <label className="settings-field">
                <span>Festtagskiste (€)</span>
                <input
                  type="number"
                  name="feastPrice"
                  min="0"
                  step="0.01"
                  defaultValue={(boxes.feastPriceCents / 100).toFixed(2)}
                />
              </label>
              <label className="settings-check">
                <input type="checkbox" name="sundayDuel" defaultChecked={boxes.sundayDuel} />
                <span>Koch-Duell am Sonntag</span>
              </label>
            </fieldset>
          </AutoSaveForm>
        </section>

        <section id="settings-anzeige" className="panel settings-card" aria-labelledby="display-title">
          <h2 className="panel__title" id="display-title">
            Anzeige
          </h2>
          <DisplaySync sound={display.sound} reduceMotion={display.reduceMotion} />
          <AutoSaveForm
            action={saveDisplaySettingsAction}
            className="settings-form"
            label="Anzeige"
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-check">
                <input type="checkbox" name="sound" defaultChecked={display.sound} />
                <span>Ton</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="mealSound" defaultChecked={display.mealSound} />
                <span>Ton beim Ziehen (je Stufe)</span>
              </label>
              <label className="settings-check">
                <input
                  type="checkbox"
                  name="reduceMotion"
                  defaultChecked={display.reduceMotion}
                />
                <span>Bewegung reduzieren</span>
              </label>
              <label className="settings-field">
                <span>Schriftgröße TV</span>
                <select name="tvFontSize" defaultValue={String(display.tvFontSize)}>
                  <option value="100">100 %</option>
                  <option value="125">125 %</option>
                  <option value="150">150 %</option>
                </select>
              </label>
              <label className="settings-field">
                <span>Helligkeit der Karten ({display.cardBrightness} %)</span>
                <input
                  type="range"
                  name="cardBrightness"
                  min="40"
                  max="140"
                  step="5"
                  defaultValue={display.cardBrightness}
                />
              </label>
            </fieldset>
          </AutoSaveForm>
        </section>

        <section id="settings-daten" className="panel settings-card" aria-labelledby="data-title">
          <h2 className="panel__title" id="data-title">
            Daten
          </h2>
          {editable ? (
            <>
              <form action={runBackupAction} className="settings-actions">
                <button type="submit" className="btn">
                  Sicherung jetzt erstellen
                </button>
                <Link className="btn btn--quiet" href="/zuruecksetzen">
                  Zurücksetzen
                </Link>
                <Link className="btn btn--quiet" href="/papierkorb">
                  Papierkorb
                </Link>
              </form>

              {backups.length > 0 ? (
                <ul className="settings-backups">
                  {backups.map((entry) => (
                    <li key={entry.name} className="settings-backup">
                      <div>
                        <strong>{backupDateLabel(entry.mtime)}</strong>
                        <span>{backupSizeLabel(entry.size)}</span>
                        <code>{entry.name}</code>
                      </div>
                      <form action={restoreBackupAction}>
                        <input type="hidden" name="name" value={entry.name} />
                        <button type="submit" className="btn btn--quiet">
                          Wiederherstellen
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="settings-empty">Noch keine Sicherung.</p>
              )}
            </>
          ) : null}

          <div className="settings-actions settings-actions--account">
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
