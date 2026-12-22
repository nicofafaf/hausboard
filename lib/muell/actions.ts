"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { publishChange } from "../events";
import { parseMuellRhythmusForm, parseMuellTerminForm } from "./karte";
import {
  addWasteAppointment,
  deleteWasteAppointment,
  deleteWasteCycle,
  saveWasteCycle,
} from "./store";

function refresh() {
  publishChange();
  revalidatePath("/");
  revalidatePath("/tag");
  revalidatePath("/haus");
  revalidatePath("/sonntag");
  revalidatePath("/verwalten");
  revalidatePath("/tv/muell");
  revalidatePath("/tv/sonntag");
  revalidatePath("/tv/buehne");
}

function backToMuell(params: string): never {
  redirect(`/verwalten?tab=muell&${params}`);
}

/** Admin trägt einen Abfuhrtermin ein (Art + Datum). */
export async function addMuellTerminAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = parseMuellTerminForm({
    kind: formData.get("kind"),
    date: formData.get("date"),
  });
  if (!parsed.ok) backToMuell(`fehler=${encodeURIComponent(parsed.error)}`);
  await addWasteAppointment(parsed.value);
  refresh();
  backToMuell("ok=termin");
}

/** Admin löscht einen eingetragenen Termin. */
export async function deleteMuellTerminAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await deleteWasteAppointment(id);
  refresh();
  backToMuell("ok=geloescht");
}

/** Admin setzt oder ändert den Rhythmus einer Müllart. */
export async function saveMuellRhythmusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = parseMuellRhythmusForm({
    kind: formData.get("kind"),
    rhythm: formData.get("rhythm"),
    startOn: formData.get("startOn"),
  });
  if (!parsed.ok) backToMuell(`fehler=${encodeURIComponent(parsed.error)}`);
  await saveWasteCycle(parsed.value);
  refresh();
  backToMuell("ok=rhythmus");
}

/** Admin entfernt den Rhythmus einer Müllart; Einzeltermine bleiben. */
export async function deleteMuellRhythmusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const kind = String(formData.get("kind") ?? "");
  await deleteWasteCycle(kind);
  refresh();
  backToMuell("ok=rhythmus-weg");
}
