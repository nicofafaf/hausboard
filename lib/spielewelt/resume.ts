import { cookies } from "next/headers";
import { WELT_TTL_MS } from "./engine";

/**
 * Ein einziger Cookie für den Resume-Token: `code.token`. Nur httpOnly,
 * nur für diese Seite, nur sechs Stunden – kein Konto, keine Datenbank.
 */
export const WELT_RESUME_COOKIE = "welt_resume";

export async function readWeltResume(code: string): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(WELT_RESUME_COOKIE)?.value;
  if (!raw) return null;
  const separator = raw.indexOf(".");
  if (separator !== 4) return null;
  if (raw.slice(0, 4) !== code) return null;
  const token = raw.slice(5);
  return token.length >= 16 ? token : null;
}

export async function writeWeltResume(code: string, token: string): Promise<void> {
  const store = await cookies();
  store.set(WELT_RESUME_COOKIE, `${code}.${token}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(WELT_TTL_MS / 1000),
  });
}
