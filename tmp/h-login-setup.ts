import { prisma } from '../lib/db';
import { hashCode } from '../lib/codes';
async function main() {
  const id = 'runde-h-login';
  await prisma.session.deleteMany({ where: { personId: id } }).catch(() => undefined);
  await prisma.person.upsert({
    where: { id },
    update: { active: true, role: 'FAMILY', codeHash: hashCode('13579') },
    create: { id, name: 'Runde H Login', role: 'FAMILY', active: true, codeHash: hashCode('13579') },
  });
  console.log('test person ready');
  await prisma.$disconnect();
}
void main();
