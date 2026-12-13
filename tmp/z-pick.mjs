import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
const tasks = await p.task.findMany({ where: { archivedAt: null, deletedAt: null, scope: 'SHARED' }, include: { area: true } });
const comps = await p.taskCompletion.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: { task: true } });
console.log(tasks.map(t => `${t.id} | ${t.title} | ${t.points}P | ${t.area.name} (${t.area.type}) | ${t.rhythm}`).join('\n'));
console.log('--- letzte Erledigungen');
console.log(comps.map(c => `${c.completedOn} ${c.status} ${c.points}P ${c.personId} ${c.task?.title}`).join('\n'));
await p.$disconnect();
