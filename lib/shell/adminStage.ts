/**
 * Die Einrichten-Bühne: die eine Sache, die gerade wichtig ist, und daneben
 * Familie, Spiele, Geräte und Einstellungen. Reine Daten; Codes stehen hier
 * nie im Klartext.
 */
import { formatDate, isDayKey, type DayKey } from "../date";
import type { StageCard } from "./stage";
import { residents } from "../haushalt/residents";

const IMAGE = {
  src: "/kulissen/schleuse-regen.jpg",
  alt: "Eingang bei Regen am Abend",
};
const FAMILY_IMAGE = {
  src: "/kulissen/wohnzimmer-abend.jpg",
  alt: "Wohnzimmer am Abend mit warmem Licht",
};
const GAMES_IMAGE = {
  src: "/assets/familieparty/keyart-mainmenu.jpg",
  alt: "Abendliche Stadtansicht mit Weinbergen und Figuren – Keyart zu FamilieParty",
};
const DEVICE_IMAGE = {
  src: "/kulissen/pokertisch-spotlicht.jpg",
  alt: "Tisch im Spotlicht am Abend",
};
const SETTINGS_IMAGE = {
  src: "/kulissen/kueche-abend.jpg",
  alt: "Küche am Abend mit warmem Licht",
};

export interface AdminStagePerson {
  id: string;
  name: string;
  role: string;
  active: boolean;
  codeSetAt: string | null;
  avatarSeed: string | null;
}

export interface AdminStageInput {
  people: AdminStagePerson[];
  guest: { expiresAt: string } | null;
  guestSessions: number;
  /** Nur Admins sehen und setzen Codes. */
  admin: boolean;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

function dayOf(iso: string): DayKey | null {
  const day = iso.slice(0, 10);
  return isDayKey(day) ? day : null;
}

export function adminStageCards(input: AdminStageInput): StageCard[] {
  const family = residents(input.people);
  const missing = family.filter((person) => !person.codeSetAt);
  const changed =
    family
      .filter((person) => person.codeSetAt)
      .sort((left, right) => (right.codeSetAt ?? "").localeCompare(left.codeSetAt ?? ""))[0] ?? null;

  const cards: StageCard[] = [];

  if (input.admin && input.guest) {
    cards.push({
      id: "admin-main",
      title: "Gast-Code aktiv",
      shortTitle: "Gast-Code",
      tagline: `Gilt bis ${clock(input.guest.expiresAt)} · ${input.guestSessions} ${
        input.guestSessions === 1 ? "Gerät" : "Geräte"
      }`,
      meta: "Neuen Code zeigen oder widerrufen",
      image: IMAGE,
      href: "/verwaltung",
      cta: "Code zeigen",
      status: "Aktiv",
      shortStatus: "Aktiv",
    });
  } else if (input.admin && missing.length > 0) {
    const person = missing[0];
    cards.push({
      id: "admin-main",
      title: `Code für ${person.name} fehlt`,
      shortTitle: "Code fehlt",
      tagline: `Ohne Code kommt ${person.name} nicht rein.`,
      meta: "Code einmal anzeigen",
      image: IMAGE,
      href: "/verwaltung",
      cta: "Code setzen",
      status: "Fehlt",
      shortStatus: "Fehlt",
    });
  } else if (changed?.codeSetAt) {
    const day = dayOf(changed.codeSetAt);
    cards.push({
      id: "admin-main",
      title: "Zuletzt geändert",
      shortTitle: "Geändert",
      tagline: `Code für ${changed.name}`,
      meta: day ? formatDate(day) : "gerade eben",
      image: IMAGE,
      href: "/verwaltung",
      cta: "Familie öffnen",
      status: null,
    });
  } else {
    cards.push({
      id: "admin-main",
      title: "Familie einrichten",
      shortTitle: "Familie",
      tagline: "Personen und Codes an einem Ort.",
      meta: "Alles, was die Familie ändert",
      image: IMAGE,
      href: "/verwaltung",
      cta: "Familie öffnen",
      status: null,
    });
  }

  cards.push({
    id: "admin-family",
    title: "Familie",
    shortTitle: "Familie",
    tagline: `${family.length} ${family.length === 1 ? "Person" : "Personen"}${
      missing.length > 0 ? ` · ${missing.length} ohne Code` : ""
    }`,
    meta: "Personen, Codes, Aufgaben",
    image: FAMILY_IMAGE,
    href: "/verwaltung",
    cta: "Familie öffnen",
    status: null,
  });

  cards.push({
    id: "admin-devices",
    title: "Geräte und TV",
    shortTitle: "Geräte",
    tagline: "Fernseher und dieses Gerät",
    meta: "TV öffnen, Push, Licht",
    image: DEVICE_IMAGE,
    href: "/tv",
    cta: "TV öffnen",
    status: null,
  });

  cards.push({
    id: "admin-settings",
    title: "Einstellungen",
    shortTitle: "Optionen",
    tagline: "Push, Licht, Kalender, Figur",
    meta: "gilt für dieses Gerät",
    image: SETTINGS_IMAGE,
    href: "/einstellungen",
    cta: "Einstellungen öffnen",
    status: null,
  });

  // Als linke Nachbarkarte: QR und Code sind am TV ohne weiteren Tipp da.
  cards.push({
    id: "admin-games",
    title: "Spiele",
    shortTitle: "Spiele",
    tagline: "Beitreten mit Code oder QR",
    meta: "Vier Ziffern, direkt in den Raum",
    image: GAMES_IMAGE,
    href: "/spiele/beitreten",
    cta: "Beitreten",
    status: null,
  });

  return cards;
}
