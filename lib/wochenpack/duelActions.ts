"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getViewer } from "../auth";
import { isHousehold } from "../access";
import type { BoxId } from "./stages";
import { createDuel, drawDuel } from "./duelStore";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function refresh(): void {
  revalidatePath("/essen/duell");
  revalidatePath("/essen");
  revalidatePath("/essen/sammlung");
  revalidatePath("/verlauf");
  revalidatePath("/tv/essen/duell");
}

export async function startDuelAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!isHousehold(viewer)) redirect("/essen/duell?fehler=Zuschauer");
  const playerAId = field(formData, "playerAId");
  const playerBId = field(formData, "playerBId");
  const boxId = field(formData, "boxId") as BoxId;
  try {
    await createDuel({ playerAId, playerBId, boxId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Das Duell startet nicht.";
    redirect(`/essen/duell?fehler=${encodeURIComponent(message)}`);
  }
  refresh();
  redirect("/essen/duell");
}

export async function drawDuelAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!isHousehold(viewer)) redirect("/essen/duell?fehler=Zuschauer");
  const duelId = field(formData, "duelId");
  const playerId = field(formData, "playerId");
  if (playerId !== viewer.personId) {
    redirect(`/essen/duell?fehler=${encodeURIComponent("Jede Person zieht selbst.")}`);
  }
  try {
    await drawDuel({ duelId, playerId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Der Zug geht nicht.";
    redirect(`/essen/duell?fehler=${encodeURIComponent(message)}`);
  }
  refresh();
  redirect("/essen/duell");
}
