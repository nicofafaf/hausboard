/**
 * Karten für „Ich hab noch nie". Bewusst alltagstauglich: keine Mutproben,
 * keine intimen Geständnisse, kein Alkoholdruck. Die Gruppe entscheidet vor
 * jeder Karte, ob ein Finger, ein Schluck Wasser oder eine kurze Erzählung
 * passt – Aussetzen ist immer in Ordnung.
 */

export interface EveningPrompt {
  id: string;
  text: string;
  tag: string;
}

export const EVENING_PROMPTS: readonly EveningPrompt[] = [
  { id: "pyjama", text: "einen ganzen Tag im Pyjama verbracht.", tag: "Alltag" },
  { id: "soundtrack", text: "mir einen Film nur wegen des Soundtracks angesehen.", tag: "Kino" },
  { id: "pflanze", text: "eine Pflanze mehr als einmal gegossen und dabei fast ersäuft.", tag: "Zuhause" },
  { id: "kochen", text: "beim Kochen improvisiert und es danach bereut.", tag: "Küche" },
  { id: "serie", text: "eine Serie in einer Nacht durchgeschaut.", tag: "Kino" },
  { id: "schlange", text: "im Supermarkt die falsche Schlange gewählt.", tag: "Alltag" },
  { id: "geburtstag", text: "einen Geburtstag vergessen und es gerade noch gemerkt.", tag: "Freundschaft" },
  { id: "möbel", text: "ein Möbelstück ohne Anleitung aufgebaut.", tag: "Zuhause" },
  { id: "fund", text: "beim Aufräumen etwas gefunden, das ich schon vermisst hatte.", tag: "Zuhause" },
  { id: "roadtrip", text: "einen Roadtrip ohne festes Ziel gemacht.", tag: "Reisen" },
  { id: "zug", text: "im Zug die falsche Station verpasst.", tag: "Reisen" },
  { id: "buch", text: "ein Buch angefangen und nie beendet.", tag: "Alltag" },
  { id: "quiz", text: "bei einem Quiz laut mitgeraten.", tag: "Freundschaft" },
  { id: "nachricht", text: "eine Nachricht an die falsche Person geschickt.", tag: "Alltag" },
  { id: "kuchen", text: "einen Kuchen gebacken, der eher ein Fladen war.", tag: "Küche" },
  { id: "verlaufen", text: "mich im eigenen Zuhause verlaufen.", tag: "Zuhause" },
  { id: "radio", text: "ein Lied im Radio lauter gedreht und mitgesungen.", tag: "Alltag" },
  { id: "sport", text: "beim Sport die letzte Wiederholung ausgelassen.", tag: "Alltag" },
  { id: "nachrichten", text: "eine Woche lang keine Nachrichten gelesen.", tag: "Alltag" },
  { id: "spiel", text: "ein Spiel absichtlich verloren, um schneller dran zu sein.", tag: "Spiele" },
  { id: "restaurant", text: "im Restaurant etwas bestellt, das jemand anderes besser fand.", tag: "Küche" },
  { id: "brief", text: "einen Brief oder eine Karte per Post geschickt.", tag: "Freundschaft" },
  { id: "regen", text: "bei Regen die falsche Jacke dabei gehabt.", tag: "Draußen" },
  { id: "puzzle", text: "ein Puzzle mit einem fehlenden Teil beendet.", tag: "Zuhause" },
  { id: "foto", text: "beim Fotografieren die Augen zugemacht.", tag: "Alltag" },
  { id: "wecker", text: "einen Wecker ignoriert und verschlafen.", tag: "Alltag" },
  { id: "sprache", text: "im Urlaub eine Fremdsprache improvisiert.", tag: "Reisen" },
  { id: "konzert", text: "ein Konzert oder Theaterstück besucht.", tag: "Kultur" },
  { id: "wanderung", text: "beim Wandern eine Abkürzung bereut.", tag: "Draußen" },
  { id: "rezept", text: "ein Rezept mit einer Zutat ersetzt.", tag: "Küche" },
  { id: "streit", text: "einen kleinen Streit mit einer Umarmung beendet.", tag: "Freundschaft" },
  { id: "kino", text: "im Kino den Anfang verpasst.", tag: "Kino" },
  { id: "getränk", text: "ein Getränk verschüttet und es zunächst vertuscht.", tag: "Alltag" },
  { id: "rettung", text: "eine Pflanze gerettet, die schon aufgegeben war.", tag: "Zuhause" },
  { id: "fahrrad", text: "mit dem Fahrrad einen Umweg gefahren.", tag: "Draußen" },
  { id: "feier", text: "bei einer Feier als Erste oder Erster gegangen.", tag: "Freundschaft" },
  { id: "verwackelt", text: "ein Foto gemacht, das nur verwackelt war.", tag: "Alltag" },
  { id: "app", text: "eine App installiert und nie geöffnet.", tag: "Alltag" },
  { id: "einkauf", text: "beim Einkaufen etwas vergessen und ein zweites Mal los.", tag: "Alltag" },
  { id: "untertitel", text: "einen Film im Original mit Untertiteln gesehen.", tag: "Kino" },
  { id: "spät", text: "eine Nachricht erst Tage später beantwortet.", tag: "Alltag" },
  { id: "tatort", text: "beim Kochen die Küche in einen Tatort verwandelt.", tag: "Küche" },
  { id: "regeln", text: "ein Brettspiel ohne Regeln gespielt.", tag: "Spiele" },
  { id: "sonnenaufgang", text: "einen Sonnenaufgang bewusst angesehen.", tag: "Draußen" },
  { id: "see", text: "im Meer oder See die Augen aufgemacht.", tag: "Draußen" },
  { id: "kompliment", text: "ein Kompliment gemacht, das jemanden zum Lächeln brachte.", tag: "Freundschaft" },
  { id: "sternenhimmel", text: "eine Nacht unter freiem Himmel verbracht.", tag: "Draußen" },
  { id: "altesfoto", text: "ein altes Foto wiedergefunden.", tag: "Zuhause" },
  { id: "singen", text: "beim Singen den Text erfunden.", tag: "Alltag" },
  { id: "gebacken", text: "jemandem etwas Selbstgebackenes geschenkt.", tag: "Küche" },
  { id: "weitergeschaut", text: "eine Serie mit jemandem angefangen und allein weitergeschaut.", tag: "Kino" },
];

/** Fisher-Yates; `random` ist für Tests austauschbar. */
export function shufflePrompts(
  prompts: readonly EveningPrompt[] = EVENING_PROMPTS,
  random: () => number = Math.random,
): EveningPrompt[] {
  const deck = [...prompts];
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const value = Math.min(0.999999, Math.max(0, random()));
    const swapWith = Math.floor(value * (index + 1));
    [deck[index], deck[swapWith]] = [deck[swapWith], deck[index]];
  }
  return deck;
}
