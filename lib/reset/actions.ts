"use server";

import { revalidatePath } from "next/cache";
import { forbidden, redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { isSecurityUnlocked } from "../security/phrase";
import { runPgDump } from "../backup/storage";
import type { BackupEntry } from "../backup/files";
import { isResetScopeId, resetConfirmationMatches } from "./scopes";
import { runResetScope } from "./service";

/**
 * Eine Rücksetz-Aktion: Rechte, Wort, Sicherung, Löschen, zurück zur
 * Startseite mit dem Sicherungsnamen. Jede Prüfung läuft auf dem Server.
 */
export async function runResetAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  if (!(await isSecurityUnlocked(viewer.personId))) forbidden();

  const scopeValue = String(formData.get("scope") ?? "");
  if (!isResetScopeId(scopeValue)) redirect("/zuruecksetzen?fehler=bereich");

  if (!resetConfirmationMatches(String(formData.get("confirm") ?? ""))) {
    redirect("/zuruecksetzen?fehler=bestaetigung");
  }

  let backup: BackupEntry;
  try {
    backup = await runPgDump();
  } catch (error) {
    console.error(
      "Sicherung vor dem Zurücksetzen fehlgeschlagen:",
      error instanceof Error ? error.message : error,
    );
    redirect("/zuruecksetzen?fehler=sicherung");
  }

  try {
    await runResetScope(scopeValue);
  } catch (error) {
    console.error(
      "Zurücksetzen fehlgeschlagen:",
      error instanceof Error ? error.message : error,
    );
    redirect("/zuruecksetzen?fehler=loeschen");
  }

  revalidatePath("/", "layout");
  revalidatePath("/einstellungen");
  revalidatePath("/zuruecksetzen");
  redirect(`/?zurueckgesetzt=${encodeURIComponent(backup.name)}`);
}
