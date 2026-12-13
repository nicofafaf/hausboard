import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 3600_000) } });
await p.$disconnect();
writeFileSync("tmp/local-state.json", JSON.stringify({ cookies: [{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }], origins: [] }));
console.log("state ok");
