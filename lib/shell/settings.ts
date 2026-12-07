/**
 * Was der Bereich „Einstellungen" zeigt: was dieses Gerät und das Haus wirklich
 * kennen. Keine Zustandszeile – hier gibt es keine belegte Tatsache über das
 * Haus, also bleibt sie weg.
 */
export interface SettingsScene {
  peopleCount: number;
  /** Ein Kalender-Link für Mülltermine ist gespeichert. */
  calendarLinked: boolean;
  /** Der Push-Schlüssel liegt in der Umgebung. */
  pushReady: boolean;
  areaCount: number;
}

export interface SettingsLine {
  id: string;
  label: string;
  text: string;
}

export interface SettingsCard {
  id: string;
  title: string;
  value: string;
  unit: string;
  hint: string;
  href: string;
}

/** Was wirklich bekannt ist – und was nur eine Beschreibung der Funktion ist. */
export function settingsLines(scene: SettingsScene): SettingsLine[] {
  return [
    {
      id: "licht",
      label: "Licht",
      text: "Am Gerät: warmes Licht beim Öffnen, ruhiges Atmen am Fernseher.",
    },
    {
      id: "push",
      label: "Benachrichtigungen",
      text: scene.pushReady
        ? "Push ist auf dem Server vorbereitet und lässt sich am Gerät abbestellen."
        : "Push braucht noch einen Schlüssel in der Umgebung.",
    },
    {
      id: "kalender",
      label: "Müll im Kalender",
      text: scene.calendarLinked
        ? "Kalender-Link vorhanden; ein neuer Link macht den alten ungültig."
        : "Noch kein Kalender-Link erzeugt.",
    },
    {
      id: "personen",
      label: "Personen",
      text:
        scene.peopleCount === 1
          ? "1 aktive Person im Haushalt."
          : `${scene.peopleCount} aktive Personen im Haushalt.`,
    },
    {
      id: "bereiche",
      label: "Bereiche",
      text: `${scene.areaCount} Bereiche in der Konsole, unten als Schiene.`,
    },
  ];
}

export function settingsCards(scene: SettingsScene): SettingsCard[] {
  return [
    {
      id: "personen",
      title: "Personen",
      value: String(scene.peopleCount),
      unit: "aktiv",
      hint: "Namen, Rollen und Pausen",
      href: "/einstellungen",
    },
    {
      id: "kalender",
      title: "Müll im Kalender",
      value: scene.calendarLinked ? "an" : "offen",
      unit: "Abo",
      hint: scene.calendarLinked ? "Link vorhanden" : "noch kein Link erzeugt",
      href: "/muell",
    },
    // Ohne Schlüssel keine Karte: eine Funktion, die nicht geht, wird nicht beworben.
    ...(scene.pushReady
      ? [
          {
            id: "push",
            title: "Benachrichtigungen",
            value: "bereit",
            unit: "Push",
            hint: "gerätebezogen, jederzeit abbestellbar",
            href: "/einstellungen",
          },
        ]
      : []),
    {
      id: "bereiche",
      title: "Bereiche",
      value: String(scene.areaCount),
      unit: "Bereiche",
      hint: "Heute, Spiele, Haushalt, Müll, Charaktere, Einstellungen",
      href: "/",
    },
  ];
}
