import { cookies } from "next/headers";
import Link from "next/link";
import SpracheSchalter from "@/components/store/SpracheSchalter";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import AutoSaveForm from "@/components/settings/AutoSaveForm";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import FoodChipInput from "@/components/settings/FoodChipInput";
import DisplaySync from "@/components/settings/DisplaySync";
import AudioSwitch from "@/components/audio/AudioSwitch";
import KlangHaptikForm from "@/components/settings/KlangHaptikForm";
import PasskeySettings from "@/components/settings/PasskeySettings";
import DetailPage from "@/components/shell/DetailPage";
import {
  Erfolg,
  Fehler,
  Icon,
  Karte,
  Leiste,
  Leer,
  PrimaerKnopf,
  SekundaerKnopf,
} from "@/components/ui/hb";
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
  importJsonBackupAction,
} from "@/lib/settings/actions";
import {
  minuteToTime,
  parseTvAnnouncementSettings,
  TV_ANNOUNCEMENTS_KEY,
} from "@/lib/tv/announcements";
import {
  ladeSpieleabendTage,
  SPIELEABEND_AUSWAHL,
  SPIELEABEND_STANDARD,
  spieleabendAuswahlWert,
} from "@/lib/haushalt/spieleabend";
import { AREA_NAV } from "@/lib/shell/nav";
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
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
  // W7 P2: Sprache aus dem eigenen Cookie; Vorgabe Deutsch.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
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
    spieleabendTageRaw,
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
    ladeSpieleabendTage(),
  ]);

  const household = parseHouseholdSettings(householdRaw);
  const profiles = parsePersonProfiles(profilesRaw);
  const boxes = parseBoxSettings(boxesRaw);
  const display = parseDisplaySettings(displayRaw);
  const guestInfo = parseGuestInfo(guestInfoRaw);
  const tv = parseTvAnnouncementSettings(tvRaw);
  // W5 P3: fester Wochentag für den Spieleabend.
  const spieleabendWert = spieleabendAuswahlWert(spieleabendTageRaw ?? [...SPIELEABEND_STANDARD]);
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
      title={tr("set.titel")}
      icon="settings"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={AREA_NAV}
      activeHref="/einstellungen"
      back={{ href: "/" }}
      action={<Link href="/verwalten">{tr("set.einrichten")}</Link>}
    >
      <div className="settings">
        <Leiste
          ariaLabel={tr("set.jumpleiste")}
          className="settings-jump"
          items={[
            { id: "verwaltung", label: tr("set.einrichten"), href: "/verwalten", symbol: "settings" },
            { id: "haushalt", label: tr("set.haushalt"), href: "#settings-haushalt", symbol: "home" },
            { id: "personen", label: tr("set.personen"), href: "#settings-personen", symbol: "user" },
            { id: "push", label: tr("set.benachrichtigungen"), href: "#settings-benachrichtigungen", symbol: "bell" },
            { id: "kisten", label: tr("set.kisten"), href: "#settings-kisten", symbol: "chest" },
            { id: "anzeige", label: tr("set.anzeige"), href: "#settings-anzeige", symbol: "tv" },
            { id: "sprache", label: tr("set.sprache"), href: "#settings-sprache", symbol: "info" },
            { id: "daten", label: tr("set.daten"), href: "#settings-daten", symbol: "box" },
          ]}
        />
        {params.ok === "sicherung" ? <Erfolg title={tr("set.sicherungGeschrieben")} /> : null}
        {params.ok === "wiederhergestellt" ? <Erfolg title={tr("set.sicherungWiederhergestellt")} /> : null}
        {params.ok === "json-import" ? <Erfolg title={tr("set.jsonEingelesen")} /> : null}
        {params.fehler === "json-import" ? (
          <Fehler
            title={tr("set.jsonNicht")}
            text={tr("set.jsonText")}
          />
        ) : null}
        {params.ok === "gast" ? <Erfolg title={tr("set.gastGespeichert")} /> : null}
        {params.fehler === "wiederherstellen" ? (
          <Fehler
            title={tr("set.nichtWiederhergestellt")}
            text={tr("set.nichtWiederhergestelltText")}
          />
        ) : null}

        <Karte as="section" id="settings-haushalt" className="settings-card" aria-labelledby="household-title">
          <h2 className="settings-title" id="household-title">
            {tr("set.haushalt")}
          </h2>
          <AutoSaveForm
            action={saveHouseholdSettingsAction}
            className="settings-form settings-form--household"
            label={tr("set.haushalt")}
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-field">
                <span>{tr("set.name")}</span>
                <input name="name" defaultValue={household.name} maxLength={80} />
              </label>
              <label className="settings-field settings-field--wide">
                <span>{tr("set.adresse")}</span>
                <input name="address" defaultValue={household.address} maxLength={160} />
              </label>
              <label className="settings-field">
                <span>{tr("set.muellabfuhr")}</span>
                <input name="waste" defaultValue={household.waste} maxLength={120} />
              </label>
              <label className="settings-field">
                <span>{tr("set.zeitzone")}</span>
                <select name="timeZone" defaultValue={household.timeZone}>
                  <option value="Europe/Berlin">Europe/Berlin</option>
                  <option value="Europe/Vienna">Europe/Vienna</option>
                  <option value="Europe/Zurich">Europe/Zurich</option>
                </select>
              </label>
            </fieldset>
          </AutoSaveForm>
          <div className="settings-links">
            <Link href="/muell" className="settings-link"><Icon name="trash" size={18} /> {tr("set.muellplan")}</Link>
            <Link href="/kalender" className="settings-link"><Icon name="calendar" size={18} /> {token ? tr("set.kalenderAdresse") : tr("set.kalenderErzeugen")}</Link>
            {editable ? (
              <details className="settings-details">
                <summary>{tr("set.hausInfo")}</summary>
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
                  <SekundaerKnopf type="submit">{tr("set.speichern")}</SekundaerKnopf>
                </form>
              </details>
            ) : null}
          </div>
        </Karte>

        <Karte as="section" id="settings-personen" className="settings-card" aria-labelledby="people-title">
          <h2 className="settings-title" id="people-title">
            {tr("set.personen")}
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
                      <span>{tr("set.rolle")}</span>
                      <select name="role" defaultValue={person.role}>
                        <option value="ADMIN">Admin</option>
                        <option value="FAMILY">Familie</option>
                        <option value="FRIEND">Freund</option>
                        <option value="TV">TV</option>
                      </select>
                    </label>
                    <label className="settings-field">
                      <span>{tr("set.farbe")}</span>
                      <input type="color" name="color" defaultValue={profile.color} />
                    </label>
                    <label className="settings-field">
                      <span>{tr("set.geburtstag")}</span>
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
                      label={tr("set.abneigungen")}
                      initial={
                        person.dislikes.length > 0
                          ? person.dislikes
                          : profile.dislikes.split(/[,;]/).map((entry) => entry.trim()).filter(Boolean)
                      }
                      placeholder={tr("set.abneigungenPlaceholder")}
                    />
                    <FoodChipInput
                      personId={person.id}
                      kind="allergies"
                      label={tr("set.allergien")}
                      initial={
                        person.allergies.length > 0
                          ? person.allergies
                          : profile.allergies.split(/[,;]/).map((entry) => entry.trim()).filter(Boolean)
                      }
                      placeholder={tr("set.allergienPlaceholder")}
                    />
                    <SekundaerKnopf type="submit" className="settings-person__save">
                      {tr("set.allergienSpeichern")}
                    </SekundaerKnopf>
                    <label className="settings-check">
                      <input
                        type="checkbox"
                        name="notifications"
                        defaultChecked={person.getsReminders}
                      />
                      <span>{tr("set.benachrichtigungenCheck")}</span>
                    </label>
                  </fieldset>
                </AutoSaveForm>
              );
            })}
          </div>
          {editable && phraseStatus.hasPhrase && !securityUnlocked ? (
            <SecurityGate compact sprache={sprache} />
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
            sprache={sprache}
          />
          <div className="settings-links">
            <Link href="/figur" className="settings-link"><Icon name="user" size={18} /> {tr("set.figurAendern")}</Link>
            <details className="settings-details">
              <summary>{tr("set.deinCode")}</summary>
              <CodeChangeForm
                personId={viewer.personId}
                personName={viewer.name}
                requireOld={viewer.role !== "ADMIN"}
              />
            </details>
          </div>
        </Karte>

        <Karte as="section" id="settings-benachrichtigungen" className="settings-card" aria-labelledby="push-title">
          <h2 className="settings-title" id="push-title">
            {tr("set.benachrichtigungen")}
          </h2>
          <PushToggle publicKey={publicKey} />
          <PushTriggerForm prefs={viewerPrefs} />
        </Karte>

        <Karte as="section" className="settings-card" aria-labelledby="notifications-title">
          <h2 className="settings-title" id="notifications-title">
            {tr("set.benachrichtigungenAlle")}
          </h2>
          <AutoSaveForm
            action={saveNotificationSettingsAction}
            className="settings-form settings-form--wide"
            label={tr("set.benachrichtigungen")}
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-check">
                <input type="checkbox" name="mealPack" defaultChecked={all("mealPack")} />
                <span>{tr("set.essenspack")}</span>
              </label>
              <label className="settings-check">
                <input
                  type="checkbox"
                  name="shoppingDone"
                  defaultChecked={all("shoppingDone")}
                />
                <span>{tr("set.einkaufFertig")}</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="waste" defaultChecked={all("waste")} />
                <span>{tr("set.muellVorabend")}</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="tasks" defaultChecked={all("tasks")} />
                <span>{tr("set.offeneAufgaben")}</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="tv" defaultChecked={tv.enabled} />
                <span>{tr("set.tvAnsagen")}</span>
              </label>
              <label className="settings-field" data-settings-spieleabend>
                <span>{tr("set.spieleabend")}</span>
                <select name="spieleabend" defaultValue={spieleabendWert}>
                  {SPIELEABEND_AUSWAHL.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="settings-field">
                <span>{tr("set.tvVon")}</span>
                <input type="time" name="tvFrom" defaultValue={minuteToTime(tv.fromMinute)} />
              </label>
              <label className="settings-field">
                <span>{tr("set.tvBis")}</span>
                <input type="time" name="tvTo" defaultValue={minuteToTime(tv.toMinute)} />
              </label>
              <label className="settings-field">
                <span>{tr("set.tvLautstaerke", { p: Math.round(tv.volume * 100) })}</span>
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
        </Karte>

        <Karte as="section" id="settings-kisten" className="settings-card" aria-labelledby="boxes-title">
          <h2 className="settings-title" id="boxes-title">
            {tr("set.kisten")}
          </h2>
          <AutoSaveForm
            action={saveBoxSettingsAction}
            className="settings-form"
            label={tr("set.kisten")}
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <div className="settings-static">
                <span>{tr("set.zuege")}</span>
                <strong>{WEEK_PACK_SIZE}</strong>
              </div>
              <div className="settings-static">
                <span>{tr("set.alltagskiste")}</span>
                <strong>{tr("set.gratis")}</strong>
              </div>
              <label className="settings-field">
                <span>{tr("set.feierabend")}</span>
                <input
                  type="number"
                  name="eveningPrice"
                  min="0"
                  step="0.01"
                  defaultValue={(boxes.eveningPriceCents / 100).toFixed(2)}
                />
              </label>
              <label className="settings-field">
                <span>{tr("set.festtag")}</span>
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
                <span>{tr("set.kochDuell")}</span>
              </label>
            </fieldset>
          </AutoSaveForm>
        </Karte>

        <Karte as="section" id="settings-anzeige" className="settings-card" aria-labelledby="display-title">
          <h2 className="settings-title" id="display-title">
            {tr("set.anzeige")}
          </h2>
          <AudioSwitch />
          <DisplaySync sound={display.sound} reduceMotion={display.reduceMotion} />
          <AutoSaveForm
            action={saveDisplaySettingsAction}
            className="settings-form"
            label={tr("set.anzeige")}
          >
            <fieldset className="settings-fieldset" disabled={!editable}>
              <label className="settings-check" hidden style={{ display: "none" }}>
                <input type="checkbox" name="sound" defaultChecked={display.sound} />
                <span>{tr("set.tonAlt")}</span>
              </label>
              <label className="settings-check">
                <input type="checkbox" name="mealSound" defaultChecked={display.mealSound} />
                <span>{tr("set.tonZiehen")}</span>
              </label>
              <label className="settings-check">
                <input
                  type="checkbox"
                  name="reduceMotion"
                  defaultChecked={display.reduceMotion}
                />
                <span>{tr("set.bewegung")}</span>
              </label>
              <label className="settings-field">
                <span>{tr("set.schriftgroesse")}</span>
                <select name="tvFontSize" defaultValue={String(display.tvFontSize)}>
                  <option value="100">100 %</option>
                  <option value="125">125 %</option>
                  <option value="150">150 %</option>
                </select>
              </label>
              <label className="settings-field">
                <span>{tr("set.helligkeit", { p: display.cardBrightness })}</span>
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
        </Karte>

        <Karte as="section" id="settings-klang" className="settings-card" aria-labelledby="klang-title">
          <h2 className="settings-title" id="klang-title">
            {tr("set.klangHaptik")}
          </h2>
          <KlangHaptikForm />
        </Karte>

        <Karte as="section" id="settings-sprache" className="settings-card" aria-labelledby="language-title">
          <h2 className="settings-title" id="language-title">
            {tr("set.sprache")}
          </h2>
          <SpracheSchalter sprache={sprache} />
          <p className="settings-hint">{tr("sprache.hinweis")}</p>
        </Karte>

        <Karte as="section" id="settings-daten" className="settings-card" aria-labelledby="data-title">
          <h2 className="settings-title" id="data-title">
            {tr("set.daten")}
          </h2>
          {editable ? (
            <>
              <form action={runBackupAction} className="settings-actions">
                <PrimaerKnopf type="submit">{tr("set.sicherungErstellen")}</PrimaerKnopf>
                <a className="hb-btn hb-btn--secondary" href="/api/sicherung/json">
                  {tr("set.jsonExport")}
                </a>
                <SekundaerKnopf href="/einstellungen">{tr("set.zuruecksetzen")}</SekundaerKnopf>
                <SekundaerKnopf href="/papierkorb">{tr("set.papierkorb")}</SekundaerKnopf>
              </form>
              <form action={importJsonBackupAction} className="settings-actions">
                <label className="settings-field">
                  <span>{tr("set.jsonEinlesenLabel")}</span>
                  <input type="file" name="file" accept=".json,application/json" required />
                </label>
                <SekundaerKnopf type="submit">{tr("set.jsonEinlesen")}</SekundaerKnopf>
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
                        <SekundaerKnopf type="submit">{tr("set.wiederherstellen")}</SekundaerKnopf>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <Leer title={tr("set.nochKeineSicherung")} text={tr("set.sicherungText")} symbol="box" />
              )}
            </>
          ) : null}

          <div className="settings-actions settings-actions--account">
            <SekundaerKnopf href="/konto">{tr("set.kontoLoeschen")}</SekundaerKnopf>
            <form action={logoutAction}>
              <SekundaerKnopf type="submit">{tr("set.abmelden")}</SekundaerKnopf>
            </form>
            <form action={logoutAllAction}>
              <SekundaerKnopf type="submit">{tr("set.alleGeraete")}</SekundaerKnopf>
            </form>
          </div>
        </Karte>
      </div>
    </DetailPage>
  );
}
