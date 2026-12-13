import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
await p.packSession.deleteMany({ where: { code: '7777' } });
await p.packSession.create({ data: { code: '7777', tier: 'bronze', serial: 'BRZ-TEST', progress: 0, notches: 0, phase: 'zu', cards: [] } });
await p.$disconnect();
const res = await fetch('http://127.0.0.1:3008/api/packs/session/7777?stream=1');
console.log('status', res.status, res.headers.get('content-type'));
const reader = res.body.getReader();
const dec = new TextDecoder();
let buf = '';
const read = (async () => {
  for (let i = 0; i < 40; i += 1) {
    const { value, done } = await reader.read();
    if (done) { console.log('stream zu'); break; }
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n\n').filter(Boolean);
    buf = lines.pop() ?? '';
    for (const line of lines) console.log('frame', line.slice(0, 120));
  }
})();
for (const progress of [0.1, 0.3, 0.5, 0.8, 1]) {
  await new Promise((r) => setTimeout(r, 700));
  const r = await fetch('http://127.0.0.1:3008/api/packs/session/7777', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phase: progress >= 1 ? 'offen' : 'riss', progress, notches: Math.floor(progress * 7) }) });
  console.log('post', progress, r.status);
}
await new Promise((r) => setTimeout(r, 1500));
await reader.cancel().catch(() => {});
await read.catch(() => {});
