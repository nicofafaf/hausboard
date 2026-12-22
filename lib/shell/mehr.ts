/** Echte Ziele der Seite /mehr – nur Funktionen, die es im Haushalt gibt. */
export interface MehrLink {
  href: string;
  label: string;
  hint: string;
}

export function mehrLinks(role: string | null): MehrLink[] {
  const links: MehrLink[] = [
    {
      href: "/einstellungen",
      label: "Konto und Einstellungen",
      hint: "Code, Figur, Benachrichtigungen, Sicherung",
    },
    {
      href: "/gast-info",
      label: "Haus-Info für Gäste",
      hint: "WLAN, Bad, Essenszeiten",
    },
  ];
  if (role === "ADMIN") {
    links.push({
      href: "/personen",
      label: "Gäste und Personen",
      hint: "Gast-Zugänge verlängern, beenden oder Rollen ändern",
    });
  }
  return links;
}
