"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { runPgDump } from "./storage";

/** Admin: Sicherung sofort auslösen (sonst täglich um 03:30). */
export async function runBackupAction(): Promise<void> {
  await requireAdmin();
  let ok = true;
  try {
    await runPgDump();
  } catch (error) {
    ok = false;
    console.error(
      "Sicherung fehlgeschlagen:",
      error instanceof Error ? error.message : error,
    );
  }
  revalidatePath("/einstellungen");
  redirect(ok ? "/einstellungen?ok=sicherung" : "/einstellungen?fehler=sicherung");
}
