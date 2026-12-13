import { prisma } from "../lib/db";

async function main() {
  const rows = await prisma.familiePartyHandAudit.findMany({
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  console.log(JSON.stringify(rows, null, 2));
  await prisma.$disconnect();
}

void main();
