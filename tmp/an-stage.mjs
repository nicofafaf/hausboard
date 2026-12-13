import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
const s = await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 600_000) } });
const res = await fetch("http://127.0.0.1:3008/api/tv/haushalt", { headers: { cookie: `hausboard_session=${token}` } });
const b = await res.json();
console.log("STAGE", JSON.stringify(b.view.stage.map((c) => [c.name, c.must, c.tasks.length])));
console.log("PEOPLE", JSON.stringify(b.view.people.map((x) => x.name)));
await p.session.delete({ where: { id: s.id } });
await p.$disconnect();
