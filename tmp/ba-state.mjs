import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const name = process.argv[2] ?? "Nico";
const out = process.argv[3] ?? "tmp/ba-a.json";
const person = await p.person.findFirst({ where: { name } });
if (!person) { console.log("keine Person", name); process.exit(1); }
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: person.id, role: person.role, expiresAt: new Date(Date.now() + 4 * 3600_000) } });
await p.$disconnect();
writeFileSync(out, JSON.stringify({ cookies: [{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }], origins: [] }));
console.log("state", name, out, person.role);
