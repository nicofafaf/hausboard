/** Runde X: lokale Testdaten für den Beleg (Wochenpack aufdecken, Müll heute). */
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
const prisma = new PrismaClient();

const berlin = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' }));
const dayKey = `${berlin.getFullYear()}-${String(berlin.getMonth() + 1).padStart(2, '0')}-${String(berlin.getDate()).padStart(2, '0')}`;
const d = new Date(Date.UTC(berlin.getFullYear(), berlin.getMonth(), berlin.getDate()));
const dayNum = (d.getUTCDay() + 6) % 7;
const monday = new Date(d);
monday.setUTCDate(d.getUTCDate() - dayNum);
const startsOn = monday.toISOString().slice(0, 10);
const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
const week = 1 + Math.round(((d - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
const weekKey = `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
console.log('today', dayKey, 'week', weekKey, 'startsOn', startsOn);

const backup = { waste: null, packId: null };
const gelb = await prisma.wasteSchedule.findUnique({ where: { kind: 'gelb' } });
if (gelb) {
  backup.waste = { kind: gelb.kind, startOn: gelb.startOn };
  await prisma.wasteSchedule.update({ where: { kind: 'gelb' }, data: { startOn: dayKey } });
  console.log('waste gelb ->', dayKey);
}

const existing = await prisma.weekPack.findFirst({ where: { weekKey } });
if (!existing) {
  const recipes = await prisma.recipe.findMany({ take: 7, orderBy: { name: 'asc' } });
  const pack = await prisma.weekPack.create({
    data: {
      weekKey,
      startsOn,
      active: true,
      revealedCount: 3,
      cards: {
        create: recipes.map((recipe, index) => ({
          recipeId: recipe.id,
          drawIndex: index,
          dayIndex: index,
          stage: 'alltag',
          sortOrder: index,
        })),
      },
    },
  });
  backup.packId = pack.id;
  console.log('pack', pack.id, recipes.map((r) => r.name).join(' | '));
} else {
  console.log('pack exists', existing.id, existing.revealedCount);
}

fs.writeFileSync('/tmp/x-backup.json', JSON.stringify(backup));
await prisma.$disconnect();
