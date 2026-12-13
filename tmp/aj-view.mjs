import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
const env = {}; for (const line of readFileSync(".env","utf8").split("\n")) { const i=line.indexOf("="); if (i>0) env[line.slice(0,i).trim()] = line.slice(i+1).trim().replace(/^["']|["']$/g,""); }
const prisma = new PrismaClient();
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
const s = await prisma.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now()+3600e3) } });
const res = await fetch("http://127.0.0.1:3008/api/tv/haushalt", { headers: { cookie: `hausboard_session=${token}` } });
const body = await res.json();
console.log("MUST", body.view.mustCount, "OPEN", body.view.openCount, "SENTENCE", body.view.sentence);
console.log("TASKS", JSON.stringify(body.view.tasks.map((t) => [t.title.slice(0, 20), t.points, t.overdue, t.personName])));
await prisma.session.delete({ where: { id: s.id } });
await prisma.$disconnect();
