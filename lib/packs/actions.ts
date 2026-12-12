"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import { isPackTier, type PackTier } from "./tiers";
import { openPack, type OpenedPack } from "./store";
import { createPackSession, type PackSessionState } from "./session";

/** Zieht sieben Karten. Kein Einsatz, kein Kauf, kein Taler. */
export async function openPackAction(tier: string): Promise<OpenedPack> {
  const viewer = await requireFamily();
  if (!isPackTier(tier)) throw new Error("Unbekanntes Tier.");
  const result = await openPack({ tier: tier as PackTier, personId: viewer.personId });
  revalidatePath("/packs");
  revalidatePath("/packs/sammlung");
  revalidatePath("/einkauf");
  revalidatePath("/essen");
  publishChange();
  return result;
}

/** Eröffnet eine kurze Sitzung für den TV. */
export async function startPackSessionAction(input: {
  tier: string;
  serial: string;
}): Promise<PackSessionState | null> {
  await requireFamily();
  if (!isPackTier(input.tier)) return null;
  return createPackSession({
    tier: input.tier as PackTier,
    serial: String(input.serial).slice(0, 40),
  });
}
