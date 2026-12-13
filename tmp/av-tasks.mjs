import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const rows = await p.task.findMany({ select: { id: true, title: true }, orderBy: { id: "asc" } });
console.log(rows.length);
for (const r of rows) console.log(`${r.id}\t${r.title.length}\t${r.title}`);
await p.$disconnect();
