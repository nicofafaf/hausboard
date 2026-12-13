import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const tasks = await prisma.task.findMany({ where: { archivedAt: null, deletedAt: null }, select: { title: true, rhythm: true } });
const sorted = tasks.map((t) => ({ title: t.title, len: t.title.length, rhythm: t.rhythm })).sort((a, b) => b.len - a.len);
console.log("LAENGSTEN", JSON.stringify(sorted.slice(0, 5), null, 1));
console.log("MITTEL", Math.round(sorted.reduce((s, t) => s + t.len, 0) / sorted.length));
await prisma.$disconnect();
