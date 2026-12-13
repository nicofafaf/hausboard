import { PrismaClient } from "@prisma/client";
import { hashCode } from "@/lib/codes";
async function main() {
  const prisma = new PrismaClient();
  for (const [id, code] of [["ada", "12345"], ["bo", "54321"]]) {
    await prisma.person.upsert({ where: { id }, update: { codeHash: hashCode(code), active: true }, create: { id, name: id, role: "FAMILY", active: true, codeHash: hashCode(code) } });
  }
  await prisma.$disconnect();
  console.log("ok");
}
main();
