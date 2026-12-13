/** Runde X: die gelbe Tonne wieder auf die echten Termine stellen. */
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
const prisma = new PrismaClient();
const backup = JSON.parse(fs.readFileSync('/tmp/x-backup.json', 'utf8'));
if (backup.waste) {
  await prisma.wasteSchedule.update({
    where: { kind: 'gelb' },
    data: { startOn: backup.waste.startOn, termsJson: backup.terms ?? null },
  });
  console.log('gelb restored', backup.waste.startOn);
}
await prisma.$disconnect();
