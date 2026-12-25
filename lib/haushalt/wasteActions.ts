"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer, requireFamily } from "../auth";
import { isHousehold } from "../access";
import { addDays, diffDays, isDayKey, todayKey } from "../date";
import { publishChange } from "../events";
import {
  claimWastePickup,
  deleteWasteException,
  deleteWasteSchedule,
  findFamilyPerson,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
  markWasteBroughtIn,
  markWastePutOut,
  saveWasteException,
  setSetting,
  undoWasteConfirmation,
  saveWasteSchedule,
} from "../repo";
import { assigneeForWeek } from "./rotation";
import { isValidWasteTvToken } from "./wasteTvToken";
import { WASTE_HAZARD_DAYS } from "./wasteReminder";
import { WASTE_FEED_TOKEN_KEY, newFeedToken } from "./wasteFeed";
import {
  isWasteKind,
  parseWasteExceptionForm,
  parseWasteForm,
  shiftFollowingExceptions,
  wasteOccurrences,
  wastePickupsOn,
  type WasteKind,
} from "./waste";

function refresh() {
  publishChange();
  revalidatePath("/");
  revalidatePath("/muell");
  revalidatePath("/bereich/muell");
  revalidatePath("/tv");
  revalidatePath("/tv/erinnerung");
  revalidatePath("/tv/erinnerung/abend");
}

/** Nur die eigenen Seiten als Rücksprungziel – nichts von außen Steuerbares. */
function returnTo(formData: FormData): string {
  const raw = formData.get("returnTo");
  return raw === "/tv/erinnerung" || raw === "/tv/erinnerung/abend"
    ? "/tv/erinnerung/abend"
    : "/muell";
}

/**
 * Wer darf hier schreiben? Die Familie über ihre Sitzung, der Fernseher über
 * den kurzlebigen TV-Schlüssel. Alles andere wird abgewiesen.
 */
async function wasteWriter(
  formData: FormData,
  kind: WasteKind,
  date: string,
): Promise<{ tv: boolean; personId: string | null } | null> {
  if (isValidWasteTvToken(formData.get("token"), kind, date)) {
    return { tv: true, personId: null };
  }
  const viewer = await getViewer();
  if (viewer && isHousehold(viewer)) {
    return { tv: false, personId: viewer.personId };
  }
  return null;
}

function readPickup(formData: FormData): { kind: WasteKind; date: string } | null {
  const kind = formData.get("kind");
  const date = formData.get("date");
  if (typeof kind !== "string" || !isWasteKind(kind)) return null;
  if (typeof date !== "string" || !isDayKey(date) || addDays(date, 0) !== date) return null;
  return { kind, date };
}

export async function rotateWasteFeedTokenAction(): Promise<void> {
  await requireFamily();
  await setSetting(WASTE_FEED_TOKEN_KEY, newFeedToken());
  revalidatePath("/einstellungen");
  redirect("/einstellungen?ok=abo");
}

export async function saveWasteScheduleAction(formData: FormData): Promise<void> {
  await requireFamily();
  const parsed = parseWasteForm(formData);
  if (!parsed.ok) {
    redirect(`/muell?fehler=${encodeURIComponent(parsed.error)}`);
  }
  if (parsed.value.rhythm === "once" && parsed.value.startOn < todayKey()) {
    redirect(`/muell?fehler=${encodeURIComponent("Ein einmaliger Termin darf nicht in der Vergangenheit liegen.")}`);
  }

  await saveWasteSchedule(parsed.value);
  refresh();
  redirect(`/muell?ok=1&bearbeiten=${parsed.value.kind}`);
}

export async function deleteWasteScheduleAction(formData: FormData): Promise<void> {
  await requireFamily();
  const kind = formData.get("kind");
  if (!isWasteKind(kind)) return;
  await deleteWasteSchedule(kind);
  refresh();
  redirect("/muell?ok=geloescht");
}

export async function markWastePutOutAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const pickup = readPickup(formData);
  const today = todayKey();
  if (
    !pickup ||
    pickup.date < addDays(today, -1) ||
    pickup.date > addDays(today, 1)
  ) {
    redirect(`/muell?fehler=${encodeURIComponent("Dieser Termin kann gerade nicht bestätigt werden.")}`);
  }

  const [schedules, exceptions] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
  ]);
  if (
    !wastePickupsOn(schedules, pickup.date, [], exceptions).some(
      (entry) => entry.kind === pickup.kind,
    )
  ) {
    redirect(`/muell?fehler=${encodeURIComponent("Dieser Mülltermin ist nicht mehr aktuell.")}`);
  }

  await markWastePutOut(pickup.kind, pickup.date, viewer.personId);
  refresh();
  redirect("/muell?ok=rausgestellt");
}

/**
 * Zusage „ich stelle sie raus“. Funktioniert am Handy mit Sitzung und am TV
 * über den Schlüssel, den die TV-Seite selbst mitbringt.
 */
export async function claimWasteAction(formData: FormData): Promise<void> {
  const pickup = readPickup(formData);
  const back = returnTo(formData);
  if (!pickup) {
    redirect(`${back}?fehler=${encodeURIComponent("Dieser Termin ist unbekannt.")}`);
  }

  const writer = await wasteWriter(formData, pickup.kind, pickup.date);
  if (!writer) {
    redirect(`${back}?fehler=${encodeURIComponent("Du bist nicht angemeldet. Melde dich am Handy an.")}`);
  }

  const personId = formData.get("personId");
  const person = typeof personId === "string" ? await findFamilyPerson(personId) : null;
  if (!person || !person.active || person.role === "GUEST") {
    redirect(`${back}?fehler=${encodeURIComponent("Diese Person gibt es nicht.")}`);
  }

  const days = diffDays(todayKey(), pickup.date);
  if (days < 0 || days > WASTE_HAZARD_DAYS) {
    redirect(
      `${back}?fehler=${encodeURIComponent("Eine Zusage ist nur für die nächsten Termine möglich.")}`,
    );
  }

  await claimWastePickup(pickup.kind, pickup.date, person.id);
  refresh();
  redirect(`${back}?ok=zusage`);
}

/** „Erledigt“: rausgestellt, in wessen Namen auch immer zugesagt wurde. */
export async function confirmWasteDoneAction(formData: FormData): Promise<void> {
  const pickup = readPickup(formData);
  const back = returnTo(formData);
  if (!pickup) {
    redirect(`${back}?fehler=${encodeURIComponent("Dieser Termin ist unbekannt.")}`);
  }

  const writer = await wasteWriter(formData, pickup.kind, pickup.date);
  if (!writer) {
    redirect(`${back}?fehler=${encodeURIComponent("Du bist nicht angemeldet. Melde dich am Handy an.")}`);
  }

  const confirmations = await listWasteConfirmations(pickup.date, pickup.date);
  const existing = confirmations.find(
    (entry) => entry.kind === pickup.kind && entry.date === pickup.date,
  );
  let personId = existing?.claimedByPersonId ?? writer.personId;

  if (!personId) {
    // Am TV ohne Zusage: die Person, die laut Rotation dran ist.
    const snapshot = await loadSnapshot(todayKey());
    personId = assigneeForWeek(pickup.date, snapshot.people, snapshot.pauses)?.id ?? null;
  }
  if (!personId) {
    redirect(
      `${back}?fehler=${encodeURIComponent("Die Person fehlt. Wähle zuerst eine Person.")}`,
    );
  }

  await markWastePutOut(pickup.kind, pickup.date, personId);
  refresh();
  redirect(`${back}?ok=erledigt`);
}

/**
 * „Erledigt“ auf der Bühne: setzt den Termin für die Familie als
 * rausgebracht, ohne Seitenwechsel. Die Karte zeigt danach, wer und wann.
 */
export async function confirmWasteStageAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const date = formData.get("date");
  const rawKinds = formData.get("kinds");
  if (typeof date !== "string" || !isDayKey(date) || typeof rawKinds !== "string") {
    redirect(`/muell?fehler=${encodeURIComponent("Dieser Termin ist unbekannt.")}`);
  }

  const kinds = rawKinds.split(",").filter(isWasteKind);
  const today = todayKey();
  if (kinds.length === 0 || date < addDays(today, -1) || date > addDays(today, 1)) {
    redirect(
      `/muell?fehler=${encodeURIComponent("Dieser Termin kann gerade nicht bestätigt werden.")}`,
    );
  }

  const [schedules, exceptions] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
  ]);
  const valid = wastePickupsOn(schedules, date, [], exceptions);
  for (const kind of kinds) {
    if (!valid.some((pickup) => pickup.kind === kind)) {
      redirect(`/muell?fehler=${encodeURIComponent("Dieser Mülltermin ist nicht mehr aktuell.")}`);
    }
    await markWastePutOut(kind, date, viewer.personId);
  }

  refresh();
}

export async function saveWasteExceptionAction(formData: FormData): Promise<void> {
  await requireFamily();
  const parsed = parseWasteExceptionForm(formData);
  if (!parsed.ok) {
    redirect(`/muell?fehler=${encodeURIComponent(parsed.error)}`);
  }

  const today = todayKey();
  if (parsed.value.date < today) {
    redirect(
      `/muell?fehler=${encodeURIComponent("Ausnahmen gelten nur für heutige oder kommende Termine.")}`,
    );
  }
  if (parsed.value.movedTo && parsed.value.movedTo < today) {
    redirect(
      `/muell?fehler=${encodeURIComponent("Der neue Abholtag darf nicht in der Vergangenheit liegen.")}`,
    );
  }

  const schedules = await listWasteSchedules();
  const schedule = schedules.find((entry) => entry.kind === parsed.value.kind);
  const belongsToRhythm = schedule
    ? wasteOccurrences(schedule, today).some(
        (occurrence) => occurrence.originalDate === parsed.value.date,
      )
    : false;
  if (!belongsToRhythm) {
    redirect(
      `/muell?fehler=${encodeURIComponent("Dieser Abholtag gehört nicht zum eingetragenen Rhythmus.")}`,
    );
  }

  await saveWasteException(parsed.value);

  // „Ganze Woche verschiebt sich“: alle folgenden Termine im selben Abstand.
  const alsoFollowing = formData.get("alsoFollowing") === "on";
  if (alsoFollowing && parsed.value.movedTo && schedule) {
    const delta = diffDays(parsed.value.date, parsed.value.movedTo);
    const existing = await listWasteExceptions();
    const shifts = shiftFollowingExceptions(schedule, parsed.value.date, delta, existing);
    for (const shift of shifts) await saveWasteException(shift);
  }

  refresh();
  redirect("/muell?ok=ausnahme");
}

export async function deleteWasteExceptionAction(formData: FormData): Promise<void> {
  await requireFamily();
  const pickup = readPickup(formData);
  if (!pickup) return;
  await deleteWasteException(pickup.kind, pickup.date);
  refresh();
  redirect("/muell?ok=ausnahme-weg");
}

export async function undoWasteConfirmationAction(formData: FormData): Promise<void> {
  await requireFamily();
  const pickup = readPickup(formData);
  const today = todayKey();
  if (!pickup || pickup.date < addDays(today, -7) || pickup.date > addDays(today, 1)) {
    redirect(
      `/muell?fehler=${encodeURIComponent("Diese Bestätigung lässt sich nicht mehr zurücknehmen.")}`,
    );
  }

  const step = await undoWasteConfirmation(pickup.kind, pickup.date);
  refresh();
  redirect(
    `/muell?ok=${
      step === "broughtIn"
        ? "zurueck-reingeholt"
        : step === "putOut"
          ? "zurueck-rausgestellt"
          : "zurueck-nichts"
    }`,
  );
}

export async function markWasteBroughtInAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const pickup = readPickup(formData);
  const today = todayKey();
  if (!pickup || pickup.date > today) {
    redirect(`/muell?fehler=${encodeURIComponent("Das Reinstellen ist erst nach dem Abholtag möglich.")}`);
  }

  const confirmations = await listWasteConfirmations(pickup.date, pickup.date);
  const confirmation = confirmations.find(
    (entry) => entry.kind === pickup.kind && entry.date === pickup.date,
  );
  if (!confirmation?.putOutAt) {
    redirect(`/muell?fehler=${encodeURIComponent("Die Bestätigung fehlt. Bestätige zuerst „Rausgestellt“.")}`);
  }

  await markWasteBroughtIn(pickup.kind, pickup.date, viewer.personId);
  refresh();
  redirect("/muell?ok=reingeholt");
}
