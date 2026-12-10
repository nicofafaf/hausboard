import AreaPage from "@/components/shell/AreaPage";
import FamilyCodesPanel from "@/components/settings/FamilyCodesPanel";
import { requireFamily } from "@/lib/auth";
import { AREA_COUNT } from "@/lib/shell/areas";
import { settingsCards, settingsLines } from "@/lib/shell/settings";
import { listPeople, getSetting } from "@/lib/repo";
import { WASTE_FEED_TOKEN_KEY } from "@/lib/haushalt/wasteFeed";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einstellungen · HausBoard" };

/**
 * Einstellungen als Konsolen-Bereich: was dieses Gerät und das Haus wirklich
 * kennen. Ohne Zustandszeile – hier gibt es keine belegte Tatsache über das
 * Haus, also bleibt sie weg.
 */
export default async function SettingsAreaPage() {
  const viewer = await requireFamily();
  const people = (await listPeople()).filter(
    (person) => person.active && person.role !== "GUEST",
  );
  const token = await getSetting(WASTE_FEED_TOKEN_KEY);
  const scene = {
    peopleCount: people.length,
    calendarLinked: Boolean(token),
    pushReady: Boolean(process.env.VAPID_PUBLIC_KEY?.trim()),
    areaCount: AREA_COUNT,
  };

  return (
    <AreaPage
      content={{
        title: "Einstellungen",
        sentence:
          "Licht, Benachrichtigungen, Kalender und Personen – was dieses Gerät tun soll und was das Haus schon weiß.",
        cards: settingsCards(scene),
        action: {
          label: "Einstellungen öffnen",
          hint: "Push, Licht und Kalender am Gerät",
          href: "/einstellungen",
        },
      }}
      stage={
        <div className="settings">
          <ul className="settings__list" aria-label="Einstellungen im Überblick">
            {settingsLines(scene).map((line) => (
              <li key={line.id} className="settings__item">
                <span className="settings__label">{line.label}</span>
                <span className="settings__text">{line.text}</span>
              </li>
            ))}
          </ul>
          <FamilyCodesPanel role={viewer.role} />
        </div>
      }
    />
  );
}
