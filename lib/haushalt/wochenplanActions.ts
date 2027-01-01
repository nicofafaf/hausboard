"use server";

/**
 * W5 P11: Wochenplan speichern. Nur der Haushalt (Admin) ändert den Plan;
 * die sieben Tagesfelder kommen als `tag-0` … `tag-6`.
 */
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../auth";
import { setzeWochenplan, WOCHENPLAN_TAGE, type Wochenplan } from "./wochenplan";

export async function speichereWochenplanAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const roh: Wochenplan = {};
  for (const tag of WOCHENPLAN_TAGE) {
    const wert = formData.get(`tag-${tag.tag}`);
    if (typeof wert === "string") roh[String(tag.tag)] = wert;
  }
  await setzeWochenplan(roh);
  revalidatePath("/woche");
  revalidatePath("/tv");
  revalidatePath("/", "layout");
}
