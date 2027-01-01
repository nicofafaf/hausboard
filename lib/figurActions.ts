"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "./auth";
import { isHousehold } from "./access";
import { canEditAvatar } from "./avatar";
import { parseFigur, serialisiereFigur, zuAltemSeed, zuAltenStyles } from "./figur";
import { setPlayerAvatar, setPlayerFigur, setPlayerStyles } from "./games/engine";
import { getRoom, mutateRoom } from "./games/runtime";
import {
  loadPerson,
  savePersonAvatar,
  savePersonAvatarStyles,
  savePersonFigur,
  savePersonName,
} from "./repo";

function refresh() {
  revalidatePath("/");
  revalidatePath("/figur");
  revalidatePath("/tv");
  revalidatePath("/tv/figur");
  revalidatePath("/muell");
  revalidatePath("/haus");
  revalidatePath("/bereich/charaktere");
  revalidatePath("/familieparty");
}

function fail(message: string, personId?: string): never {
  redirect(
    `/figur?fehler=${encodeURIComponent(message)}${personId ? `&person=${encodeURIComponent(personId)}` : ""}`,
  );
}

/**
 * Welle W3: Figur einer Familienperson speichern. Gespeichert wird nur JSON
 * aus Reglerwerten mit Versionsfeld. Für alte Anzeigen bleiben Seed und
 * 3D-Teile zusätzlich gepflegt.
 */
export async function saveFigurAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || !isHousehold(viewer)) {
    redirect("/?weiter=/figur");
  }

  const targetId = String(formData.get("person") ?? viewer.personId);
  if (!canEditAvatar({ personId: viewer.personId, role: viewer.role }, targetId)) {
    fail("Diese Figur gehört zu einer anderen Person.");
  }

  const person = await loadPerson(targetId);
  if (!person) fail("Diese Person gibt es nicht.", targetId);

  const rawName = formData.get("name");
  if (typeof rawName === "string" && rawName.trim()) {
    const name = rawName.trim();
    if (name.length > 40) fail("Der Name braucht 1 bis 40 Zeichen.", targetId);
    if (name !== person.name) await savePersonName(targetId, name);
  }

  const figur = parseFigur(String(formData.get("figur") ?? ""));
  await savePersonFigur(targetId, serialisiereFigur(figur));
  await savePersonAvatar(targetId, zuAltemSeed(figur));
  await savePersonAvatarStyles(targetId, zuAltenStyles(figur));

  refresh();
  redirect(`/figur?gespeichert=1${targetId === viewer.personId ? "" : `&person=${encodeURIComponent(targetId)}`}`);
}

/**
 * Gastfigur in der laufenden Runde speichern. Gäste ohne Konto werden genauso
 * gespeichert wie Familienpersonen – als JSON aus Reglerwerten am Spieler im
 * Raum, ohne Datenbankzeile und ohne Bild.
 */
export async function saveGastFigurAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");

  const code = String(formData.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const room = getRoom(code);
  if (!room) redirect("/bereich/spiele");

  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const figur = parseFigur(String(formData.get("figur") ?? ""));
  const json = serialisiereFigur(figur);

  mutateRoom(code, (current) =>
    setPlayerFigur(
      setPlayerAvatar(setPlayerStyles(current, playerId, zuAltenStyles(figur)), playerId, zuAltemSeed(figur)),
      playerId,
      json,
    ),
  );

  refresh();
  redirect(`/figur?gespeichert=1&code=${code}`);
}
