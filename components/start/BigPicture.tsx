"use client";

/**
 * Runde 61: Die Startseite als Big-Picture-Bühne. Die Bausteine liegen seit
 * Runde 62 in components/buehne/Buehne.tsx; hier stehen nur die Karten der
 * Startseite: zwei Reihen mit den 14 Motiven.
 */
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Hauptbereiche",
    karten: [
      {
        slug: "start",
        titel: "Start",
        hinweis: "Zu Hause",
        href: "/",
        art: "/art/karten/start-v1.svg",
        bg: "/art/keyart/start-v1.svg",
      },
      {
        slug: "heute",
        titel: "Heute",
        hinweis: "Was ansteht",
        href: "/tag",
        art: "/art/karten/heute-v1.svg",
        bg: "/art/keyart/heute-v1.png",
      },
      {
        slug: "woche",
        titel: "Woche",
        hinweis: "Der Plan",
        href: "/woche",
        art: "/art/karten/woche-v1.svg",
        bg: "/art/karten/woche-v1.svg",
      },
      {
        slug: "essen",
        titel: "Essen",
        hinweis: "Gerichte",
        href: "/essen",
        art: "/art/karten/essen-v1.svg",
        bg: "/art/keyart/essen-v1.svg",
      },
      {
        slug: "haus",
        titel: "Haus",
        hinweis: "Räume",
        href: "/haus",
        art: "/art/karten/haus-v1.svg",
        bg: "/art/keyart/haus-v1.svg",
      },
      {
        slug: "tv",
        titel: "TV",
        hinweis: "Fernsehen",
        href: "/fernbedienung",
        art: "/art/karten/tv-v1.svg",
        bg: "/art/keyart/tv-v1.svg",
      },
      {
        slug: "spiele",
        titel: "Spiele",
        hinweis: "Spielrunden",
        href: "/bereich/spiele",
        art: "/art/karten/spiele-v1.svg",
        bg: "/art/keyart/spiele-v1.svg",
      },
      {
        slug: "familieparty",
        titel: "FamilieParty",
        hinweis: "Runde starten",
        href: "/familieparty",
        art: "/art/karten/familieparty-v1.svg",
        bg: "/art/karten/familieparty-v1.svg",
      },
      {
        slug: "personen",
        titel: "Personen",
        hinweis: "Wer da ist",
        href: "/personen",
        art: "/art/karten/personen-v1.svg",
        bg: "/art/karten/personen-v1.svg",
      },
    ],
  },
  {
    titel: "Weitere",
    karten: [
      {
        slug: "einkauf",
        titel: "Einkauf",
        hinweis: "Einkaufsliste",
        href: "/einkauf",
        art: "/art/karten/einkauf-v1.svg",
        bg: "/art/karten/einkauf-v1.svg",
      },
      {
        slug: "kisten",
        titel: "Kisten",
        hinweis: "Wochenpacks",
        href: "/essen/kisten",
        art: "/art/karten/kisten-v1.svg",
        bg: "/art/karten/kisten-v1.svg",
      },
      {
        slug: "muell",
        titel: "Müll",
        hinweis: "Termine",
        href: "/muell",
        art: "/art/karten/muell-v1.svg",
        bg: "/art/karten/muell-v1.svg",
      },
      {
        slug: "verlauf",
        titel: "Verlauf",
        hinweis: "Erledigt",
        href: "/verlauf",
        art: "/art/karten/verlauf-v1.svg",
        bg: "/art/karten/verlauf-v1.svg",
      },
      {
        slug: "mehr",
        titel: "Mehr",
        hinweis: "Alles weitere",
        href: "/mehr",
        art: "/art/karten/mehr-v1.svg",
        bg: "/art/karten/mehr-v1.svg",
      },
    ],
  },
];

export default function BigPicture() {
  return <Buehne bereich="heute" reihen={REIHEN} />;
}
