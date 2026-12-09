import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import AreaPage from "@/components/shell/AreaPage";
import { requireFamily } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadScoreEntries, loadSnapshot } from "@/lib/repo";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { avatarWithStyles, resolveStyles } from "@/lib/characters/assets";
import { characterCards, characterLines } from "@/lib/shell/characters";

export const dynamic = "force-dynamic";

export const metadata = { title: "Charaktere · HausBoard" };

/**
 * Charaktere als Konsolen-Bereich: die echten Personen mit Figur, Rolle und
 * Punkten dieser Woche. Der Editor liegt unter `/figur` – dorthin führt die
 * eine Hauptaktion.
 */
export default async function CharacterAreaPage() {
  const viewer = await requireFamily();
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const people = snapshot.people.filter((person) => person.active);
  const scores = buildScoreBoard(people, await loadScoreEntries(), dayKey);
  const isAdmin = viewer.role === "ADMIN";
  const lines = characterLines(
    snapshot.people,
    snapshot.pauses,
    scores.rows,
    viewer.personId,
    dayKey,
    isAdmin,
  );

  return (
    <AreaPage
      content={{
        title: "Charaktere",
        sentence:
          "Wer mitspielt: Figur, Rolle und Punkte dieser Woche – deine eigene Figur baust du im Editor, als Admin auch die der anderen.",
        cards: characterCards(
          snapshot.people,
          scores.rows,
          people.map((person) => person.name),
        ),
        action: {
          label: "Figur bearbeiten",
          hint: "Figuren-Editor · gilt sofort am TV",
          href: "/figur",
        },
      }}
      stage={
        <div className="people">
          <ul className="people__list" aria-label="Personen im Haus">
            {lines.map((line) => {
              const person = snapshot.people.find((entry) => entry.id === line.id);
              const styles = resolveStyles(
                {
                  body: person?.bodyStyle,
                  hair: person?.hairStyle,
                  beard: person?.beardStyle,
                  brows: person?.browsStyle,
                },
                person?.avatarSeed ?? line.figureSeed,
              );
              return (
              <li
                key={line.id}
                className={line.isViewer ? "people__item is-viewer" : "people__item"}
              >
                <span className="people__portrait">
                  <AvatarPortrait
                    avatar={avatarWithStyles(line.figureSeed, styles)}
                    className="people__face"
                  />
                </span>
                <span className="people__body">
                  <span className="people__name">
                    {line.name}
                    {line.isViewer ? " · du" : ""}
                  </span>
                  <span className="people__meta">
                    {line.roleLabel}
                    {line.paused ? " · pausiert" : ""}
                    {line.inactive ? " · nicht in Rotation" : ""}
                  </span>
                  <span className="people__points">
                    {line.weekPoints} Punkte diese Woche
                    {line.hasFigure ? "" : " · noch ohne eigene Figur"}
                  </span>
                </span>
                {isAdmin || line.isViewer ? (
                  <a
                    className="btn btn--quiet people__edit"
                    href={`/figur?person=${line.id}`}
                    aria-label={`Figur von ${line.name} bearbeiten`}
                  >
                    Bearbeiten
                  </a>
                ) : null}
              </li>
              );
            })}
          </ul>
        </div>
      }
    />
  );
}
