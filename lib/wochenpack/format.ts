/**
 * Kurze Gerichtnamen für enge TV-Karten. Es wird an einer Wortgrenze gekürzt,
 * damit kein Wort mitten auseinanderfällt. Ein einzelnes überlanges Wort wird
 * notfalls hart gekürzt; das bleibt die Ausnahme.
 */
export function shortenDishName(name: string, max = 30, maxWord = 0): string {
  const clean = name.replace(/\s+/g, " ").trim();
  const words =
    maxWord > 0
      ? clean.split(" ").map((word) =>
          word.length > maxWord ? `${word.slice(0, Math.max(1, maxWord - 1))}…` : word,
        )
      : clean.split(" ");
  const joined = words.join(" ");
  if (joined.length <= max) return joined;
  const cut = joined.slice(0, Math.max(1, max - 1));
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace >= Math.floor(max * 0.45) ? cut.slice(0, lastSpace) : cut;
  const trimmed = base.trimEnd();
  return trimmed.endsWith("…") ? trimmed : `${trimmed}…`;
}
