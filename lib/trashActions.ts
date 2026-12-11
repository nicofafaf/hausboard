"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "./auth";
import { publishChange } from "./events";
import {
  restorePerson,
  restoreShoppingItemFromTrash,
  restoreTask,
} from "./trashData";

function refresh() {
  publishChange();
  revalidatePath("/papierkorb");
  revalidatePath("/", "layout");
}

/** Zurückholen aus dem Papierkorb. Nur Admins sehen und bedienen die Seite. */
export async function restoreFromTrashAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const kind = String(formData.get("kind") ?? "");
  if (!id) return;

  if (kind === "task") await restoreTask(id);
  else if (kind === "shopping") await restoreShoppingItemFromTrash(id);
  else if (kind === "person") await restorePerson(id);
  else return;

  refresh();
}
