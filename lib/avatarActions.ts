"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "./auth";
import { isHousehold } from "./access";
import { canEditAvatar, isAvatarSeed, parseAvatarSeed, encodeAvatar } from "./avatar";
import { setPlayerAvatar, setPlayerStyles } from "./games/engine";
import { getRoom, mutateRoom } from "./games/runtime";
import { stylesFromForm } from "./characters/assets";
import { loadPerson, savePersonAvatar, savePersonAvatarStyles, savePersonName } from "./repo";

function refresh() {
  revalidatePath("/");
  revalidatePath("/figur");
  revalidatePath("/tv");
  revalidatePath("/muell");
  revalidatePath("/haus");
  revalidatePath("/bereich/charaktere");
}

function fail(message: string, personId?: string): never {
  redirect(
    `/figur?fehler=${encodeURIComponent(message)}${personId ? `&person=${encodeURIComponent(personId)}` : ""}`,
  );
}

/**
 * Figur einer Familienperson speichern. Jede Person nur ihre eigene,
 * der Admin jede – dieselbe Regel wie beim Anlegen der Figur.
 */
export async function saveAvatarAction(formData: FormData): Promise<void> {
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
  if (typeof rawName === "string") {
    const name = rawName.trim();
    if (!name || name.length > 40) {
      fail("Der Name braucht 1 bis 40 Zeichen.", targetId);
    }
    if (name !== person.name) await savePersonName(targetId, name);
  }

  const raw = formData.get("seed");
  const seed = isAvatarSeed(raw) ? raw : encodeAvatar(parseAvatarSeed(String(raw ?? "")));

  const styles = stylesFromForm((name: string) => formData.get(name), seed);
  await savePersonAvatar(targetId, seed);
  await savePersonAvatarStyles(targetId, styles);
  refresh();
  redirect(`/figur?gespeichert=1${targetId === viewer.personId ? "" : `&person=${targetId}`}`);
}

/** Figur wieder auf die Initiale zurücknehmen. */
export async function clearAvatarAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || !isHousehold(viewer)) {
    redirect("/?weiter=/figur");
  }

  const targetId = String(formData.get("person") ?? viewer.personId);
  if (!canEditAvatar({ personId: viewer.personId, role: viewer.role }, targetId)) {
    fail("Diese Figur gehört zu einer anderen Person.");
  }

  await savePersonAvatar(targetId, null);
  refresh();
  redirect(
    `/figur?geloescht=1${targetId === viewer.personId ? "" : `&person=${encodeURIComponent(targetId)}`}`,
  );
}

/**
 * Gastfigur für den laufenden Abend. Gäste schreiben nie in die Datenbank –
 * der Seed hängt am Spieler im Raum und verschwindet mit ihm.
 */
export async function saveGuestAvatarAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");

  const code = String(formData.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const room = getRoom(code);
  if (!room) redirect("/bereich/spiele");

  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const raw = formData.get("seed");
  const seed = encodeAvatar(parseAvatarSeed(String(raw ?? "")));
  const styles = stylesFromForm((name: string) => formData.get(name), seed);

  mutateRoom(code, (current) =>
    setPlayerStyles(setPlayerAvatar(current, playerId, seed), playerId, styles),
  );
  redirect(`/spiele/${room.game}/${code}`);
}

/** Am Fernseher/am Handy des Gastgebers: Gastfigur wieder verwerfen. */
export async function clearGuestAvatarAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") redirect("/");

  const code = String(formData.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const playerId = String(formData.get("player") ?? "");
  const room = getRoom(code);
  if (!room) redirect("/bereich/spiele");

  const isHost = room.hostId === `p:${viewer.personId}`;
  if (!isHost && viewer.role !== "ADMIN") {
    redirect(`/spiele/${room.game}/${code}`);
  }
  if (!playerId.startsWith("g:")) redirect(`/spiele/${room.game}/${code}`);

  mutateRoom(code, (current) => setPlayerStyles(setPlayerAvatar(current, playerId, null), playerId, null));
  redirect(`/spiele/${room.game}/${code}`);
}
