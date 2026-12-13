import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
const p = new PrismaClient();
const pepper = process.env.SESSION_SECRET?.trim() ?? '';
for (const personId of ['selina','lukas']) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now()+30*86400000);
  await p.session.create({data:{tokenHash:createHash('sha256').update(`${pepper}:${token}`).digest('hex'),personId,role:'FAMILY',expiresAt,lastUsedAt:new Date(),remembered:true}});
  fs.writeFileSync(`/tmp/runde-i-${personId}.json`,JSON.stringify({token,id:personId}));
  console.log(personId,token.slice(0,6));
}
await p.$disconnect();
