import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
for (const [id, name, order] of [["an-kai", "Kai", 90], ["an-kevin", "Kevin", 91]]) {
  await p.person.create({ data: { id, name, role: "GUEST", rotationOrder: order, active: true, canConfirm: false, earnsPoints: false, getsReminders: false } });
}
const tasks = await p.task.findMany({ where: { archivedAt: null, deletedAt: null }, select: { id: true, title: true, assigneeId: true, areaId: true, scope: true } });
console.log("tasks mit assignee", tasks.filter((t) => t.assigneeId).length, "von", tasks.length);
console.log(JSON.stringify(tasks.filter((t) => t.assigneeId).slice(0, 5)));
await p.$disconnect();
