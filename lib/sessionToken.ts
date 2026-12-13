/**
 * Ein Zufallstoken aus einem Cookie wird nie gespeichert: In der Datenbank
 * steht nur dieser SHA-256-Hash mit SESSION_SECRET als Pepper.
 */
import { createHash } from "node:crypto";

export function tokenHash(token: string): string {
  const pepper = process.env.SESSION_SECRET?.trim() ?? "";
  return createHash("sha256").update(`${pepper}:${token}`).digest("hex");
}
