/** Personen-Chip: Bild oder Anfangsbuchstabe, Name, Rolle. */
export function PersonenChip({
  name,
  role,
  photo,
  inactive = false,
  className,
}: {
  name: string;
  role?: string;
  photo?: string | null;
  inactive?: boolean;
  className?: string;
}) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      className={[
        "hb-person",
        inactive ? "hb-person--inactive" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="hb-person__avatar" aria-hidden="true">
        {photo ? <img src={photo} alt="" /> : initial}
      </span>
      <span className="hb-person__name">
        {name}
        {role ? <span className="hb-person__role"> · {role}</span> : null}
      </span>
      {inactive ? <span className="hb-person__off">inaktiv</span> : null}
    </span>
  );
}
