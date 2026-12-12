"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { prisma } from "../db";

/** Ton für die eigene Person an oder aus. Gilt auf jedem Gerät dieser Person. */
export async function setSoundAction(on: boolean): Promise<{ ok: boolean }> {
  const viewer = await requireFamily();
  await prisma.person.update({
    where: { id: viewer.personId },
    data: { soundOn: Boolean(on) },
  });
  revalidatePath("/verwalten");
  revalidatePath("/haus");
  revalidatePath("/", "layout");
  return { ok: true };
}
