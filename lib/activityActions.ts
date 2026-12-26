/**
 * Server-Actions für Activity: Runde eröffnen und mit Raumcode beitreten.
 * Alles Weitere (Team wählen, starten, Begriff ziehen, Richtig/Weiter) läuft
 * über `/api/activity/[code]/action`, damit das Handy den Live-Stand direkt
 * zurückschreiben kann.
 */
"use server";

import { forbidden, redirect } from "next/navigation";
import {
  clearAttempts,
  clientIp,
  getViewer,
  isIpLocked,
  noteFailure,
} from "./auth";
import { getActivityRoom, openActivityRoom, addActivityPlayer } from "./activity/runtime";
import { activityNameForViewer, activityPlayerIdForViewer } from "./activity/server";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function activityOpenAction(): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();
  const id = activityPlayerIdForViewer(viewer);
  if (!id || viewer.kind === "guest") {
    // Gäste treten mit dem Raumcode bei; eröffnen tut die Familie.
    redirect("/activity?fehler=gast");
  }
  const room = openActivityRoom({
    id,
    name: activityNameForViewer(viewer),
    guest: false,
  });
  redirect(`/activity/${room.code}`);
}

export async function activityJoinAction(formData: FormData): Promise<void> {
  const code = field(formData, "code").replace(/\D/g, "").slice(0, 4);
  if (code.length !== 4) redirect("/activity?fehler=code");

  const ip = await clientIp();
  if (isIpLocked(ip)) redirect("/activity?fehler=gesperrt");
  const room = getActivityRoom(code);
  if (!room) {
    noteFailure(ip);
    redirect("/activity?fehler=code");
  }

  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();
  const id = activityPlayerIdForViewer(viewer);
  if (!id) redirect("/activity?fehler=code");

  clearAttempts(ip);
  addActivityPlayer(code, {
    id,
    name: activityNameForViewer(viewer),
    guest: viewer.kind !== "family",
  });
  redirect(`/activity/${code}`);
}
