/**
 * Server-Action für die TV-Kopplung. Sie prüft keine Person: Wer den Knopf am
 * Fernseher drückt, koppelt genau dieses Gerät. Danach trägt das Gerät eine
 * TV-Sitzung und braucht keinen PIN mehr.
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createTvDevice } from "./device";

export async function pairTvAction(): Promise<void> {
  await createTvDevice();
  revalidatePath("/", "layout");
  redirect("/tv");
}
