/** Runde X: Gelbe Tonne für heute eintragen (API-Termine), Beleg für „Müll raus“. */
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
const prisma = new PrismaClient();

const berlin = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' }));
const dayKey = `${berlin.getFullYear()}-${String(berlin.getMonth() + 1).padStart(2, '0')}-${String(berlin.getDate()).padStart(2, '0')}`;

const gelb = await prisma.wasteSchedule.findUnique({ where: { kind: 'gelb' } });
console.log('gelb', gelb?.startOn, gelb?.source, (gelb?.termsJson ?? '').slice(0, 200));

const backup = fs.existsSync('/tmp/x-backup.json') ? JSON.parse(fs.readFileSync('/tmp/x-backup.json', 'utf8')) : {};
backup.terms = gelb?.termsJson ?? null;
fs.writeFileSync('/tmp/x-backup.json', JSON.stringify(backup));

const terms = gelb?.termsJson ? JSON.parse(gelb.termsJson) : [];
const next = [{ date: dayKey, active: true }, ...terms.filter((t) => t.date !== dayKey)];
await prisma.wasteSchedule.update({
  where: { kind: 'gelb' },
  data: { termsJson: JSON.stringify(next), startOn: dayKey },
});
console.log('terms now', JSON.stringify(next).slice(0, 200));
await prisma.$disconnect();
