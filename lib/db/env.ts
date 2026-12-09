/**
 * Prüft beim Serverstart, ob die nötige Umgebung gesetzt ist.
 * Lieber laut abbrechen als mit stillen Vorgaben (etwa einem Standardpasswort)
 * weiterlaufen: eine halb konfigurierte Haushalts-App ist schlimmer als eine,
 * die nicht startet.
 */
export function assertServerEnv(): void {
  const problems: string[] = [];
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    problems.push(
      "DATABASE_URL fehlt (Postgres-Verbindung, z. B. postgresql://hausboard:PASSWORT@db:5432/hausboard?schema=public).",
    );
  } else if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    problems.push("DATABASE_URL muss mit postgresql:// beginnen.");
  }

  if (process.env.NODE_ENV === "production") {
    const secret = process.env.SESSION_SECRET?.trim();
    if (!secret) {
      problems.push("SESSION_SECRET fehlt (mindestens 32 Zeichen, erzeugt install.sh).");
    } else if (secret.length < 32) {
      problems.push("SESSION_SECRET ist zu kurz (mindestens 32 Zeichen).");
    }
  }

  if (problems.length === 0) return;

  for (const problem of problems) console.error(`HausBoard startet nicht: ${problem}`);
  throw new Error(`Umgebung unvollständig: ${problems.length} Problem(e).`);
}
