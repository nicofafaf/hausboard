"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily } from "./auth";
import { addDays, diffDays, isDayKey, todayKey } from "./date";
import { publishChange } from "./events";
import {
  deleteWasteException,
  deleteWasteSchedule,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  markWasteBroughtIn,
  markWastePutOut,
  saveWasteException,
  setSetting,
  undoWasteConfirmation,
  saveWasteSchedule,
} from "./repo";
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
  revalidatePath("/tv");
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
    redirect(`/muell?fehler=${encodeURIComponent("Bitte zuerst „Rausgestellt“ bestätigen.")}`);
  }

  await markWasteBroughtIn(pickup.kind, pickup.date, viewer.personId);
  refresh();
  redirect("/muell?ok=reingeholt");
}
