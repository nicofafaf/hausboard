import { prisma } from "../db";
import { loginPersonFromRow, type LoginPerson } from "./people";

/** Für die Anmeldeseite: nur sichere Felder, keine Hashes. */
export async function loadLoginPeople(): Promise<LoginPerson[]> {
  const rows = await prisma.person.findMany({
    where: { active: true, deletedAt: null, codeHash: { not: null } },
    select: {
      id: true,
      name: true,
      role: true,
      active: true,
      deletedAt: true,
      codeHash: true,
      avatarSeed: true,
      photo: true,
      expiresAt: true,
      profileDoneAt: true,
      rotationOrder: true,
    },
    orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
  });
  const now = Date.now();
  return rows
    .map((row) => loginPersonFromRow(row, now))
    .filter((person): person is LoginPerson => person !== null);
}
