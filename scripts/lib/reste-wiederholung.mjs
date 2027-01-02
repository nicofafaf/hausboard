/**
 * W24 P1: Fluechtige Lade-Texte ("Wird geladen", "Loading") im English-Modus
 * duerfen keinen roten Lauf erzeugen. Ein echter deutscher Rest bleibt auch
 * nach den Wiederholungen bestehen; ein Lade-Text bekommt eine Extra-Runde.
 */
export function istLadeText(text) {
  return /wird geladen|\bloading\b|seite lädt|tv-bühne lädt/i.test(String(text ?? ""));
}

export async function wiederholeReste({
  messen,
  neuLaden,
  maxVersuche = 3,
  maxLadeVersuche = 4,
}) {
  let letzte = await messen();
  let versuche = 1;
  let wiederholt = false;
  const grenze = () => (istLadeText(letzte.text) ? maxLadeVersuche : maxVersuche);
  while (letzte.treffer.resteListe.length > 0 && versuche < grenze()) {
    wiederholt = true;
    await neuLaden(versuche - 1);
    letzte = await messen();
    versuche += 1;
  }
  return {
    treffer: letzte.treffer,
    text: letzte.text,
    versuche,
    wiederholt,
    ladeText: istLadeText(letzte.text),
  };
}
