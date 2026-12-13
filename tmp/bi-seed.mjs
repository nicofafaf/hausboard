import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const pepper = process.env.SESSION_SECRET?.trim() ?? "";
const tok = (t) => createHash("sha256").update(`${pepper}:${t}`).digest("hex");
const out = {};
for (const [id, name] of [["ada", "Ada (Test)"], ["bo", "Bo (Test)"]]) {
  await prisma.person.upsert({ where: { id }, update: { active: true }, create: { id, name, role: "FAMILY", active: true } });
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({ data: { tokenHash: tok(token), personId: id, role: "FAMILY", expiresAt: new Date(Date.now() + 30 * 86400_000), deviceName: "Runde BI Messung", remembered: true } });
  out[id] = token;
}
console.log(JSON.stringify(out));
await prisma.$disconnect();
