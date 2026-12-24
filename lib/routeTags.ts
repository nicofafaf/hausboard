/**
 * Runde 34: Routenklassen auf <body> statt body:has(.seite).
 * Der erste Lauf kommt als kleines Skript vor dem Inhalt (kein Flackern),
 * danach hält AppFrame die Klassen bei jedem Seitenwechsel aktuell.
 * Die Funktion ist absichtlich ohne Importe, damit sie als Text inline
 * ausgeliefert werden kann.
 */
export function applyRouteTags(path: string): void {
  if (typeof document === "undefined") return;
  const body = document.body;
  const html = document.documentElement;
  if (!body || !html) return;
  const p = (path || "/").replace(/\/+$/, "") || "/";
  const all = [
    "r-eh",
    "r-budgt",
    "r-budgtrev",
    "r-essen",
    "r-samtv",
    "r-kkp",
    "r-duell",
    "r-snt",
    "r-h3d",
    "r-hausd",
    "r-chronik",
    "r-tag",
    "r-mtv",
    "r-tvzug",
    "r-wtv",
    "r-packtv",
    "r-packs",
    "r-welttv",
    "r-weltpage",
    "r-fpmenu",
    "r-spiel",
    "r-fptv",
    "r-abend",
    "r-verwalten",
    "r-einstellungen",
    "r-areapage",
    "r-stage",
    "r-tvr",
    "r-start",
    "r-mehr",
    "r-spiele",
    "r-solo",
    "r-brett",
  ];
  for (const c of all) {
    body.classList.remove(c);
    html.classList.remove(c);
  }
  const add = (c: string) => {
    body.classList.add(c);
    if (c === "r-spiel" || c === "r-fptv") html.classList.add(c);
  };
  const isEssen = p === "/essen" || p.indexOf("/essen/") === 0;
  if (p === "/essen") add("r-eh");
  if (p === "/essen/budget") add("r-budgt");
  if (p === "/essen/rueckblick") add("r-budgtrev");
  if (isEssen) add("r-essen");
  if (p === "/essen/sammlung") add("r-samtv");
  if (p === "/essen/kisten") add("r-kkp");
  if (p === "/essen/duell") add("r-duell");
  if (p === "/sonntag") add("r-snt");
  if (p === "/haus/3d") add("r-h3d");
  if (p === "/haus") add("r-hausd");
  if (p === "/chronik") add("r-chronik");
  if (p === "/tag") add("r-tag");
  if (p === "/tv/muell") add("r-mtv");
  if (p === "/tv/zug") add("r-tvzug");
  if (p === "/woche" || p === "/tv/woche") add("r-wtv");
  if (p === "/tv/pack" || p === "/packs/tv") add("r-packtv");
  if (p === "/packs" || p.indexOf("/packs/") === 0) add("r-packs");
  if (p === "/spiele/welt") add("r-welttv");
  if (p.indexOf("/spiele/welt/") === 0) add("r-weltpage");
  if (p === "/familieparty") add("r-fpmenu");
  if (p.indexOf("/familieparty/spiel") === 0 || p.indexOf("/familieparty/brett") === 0) add("r-spiel");
  if (p === "/tv/familieparty" || p === "/dev/familieparty") add("r-fptv");
  if (p === "/abend") add("r-abend");
  if (p === "/verwalten") add("r-verwalten");
  if (p === "/einstellungen") add("r-einstellungen");
  if (p.indexOf("/bereich/spiele") === 0 || p === "/gast-info") add("r-areapage");
  if (p !== "/" && p !== "/fernbedienung" && p !== "/willkommen" && p.indexOf("/tv") !== 0) add("r-stage");
  if (p === "/fernbedienung") add("r-tvr");
  if (p === "/") add("r-start");
  if (p === "/mehr") add("r-mehr");
  if (p === "/bereich/spiele") add("r-spiele");
  if (p === "/spiele/solo") add("r-solo");
  if (p === "/familieparty/brett") add("r-brett");
}
