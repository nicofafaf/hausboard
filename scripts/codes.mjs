#!/usr/bin/env node
/**
 * Familien-Codes von der Konsole aus setzen und prüfen – ohne Login.
 *
 *   npm run codes:neu -- --person Nico     neuer Code für eine Person
 *   npm run codes:neu -- --alle            neue Codes für alle Familienpersonen
 *   npm run codes:status                   wer wann einen Code bekommen hat
 *
 * Der Code wird genau einmal auf der Konsole ausgegeben und nirgends
 * gespeichert – in der Datenbank liegt wie in der App nur der scrypt-Hash.
 * Deshalb steht hier eine eigene, kleine Hash-Funktion: Das Laufzeit-Image
 * enthält kein `tsx` und keine Quelldateien, nur gebautes JavaScript.
 * `lib/codesScript.test.ts` prüft, dass beide Seiten zusammenpassen.
 */
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";

// Muss zu lib/codes.ts passen (Format "s1$N$r$p$salt$hash").
const PREFIX = "s1";
const KEY_LENGTH = 32;
const SCRYPT = { N: 16384, r: 8, p: 1 };

const CODE_DIGITS = 5;

export function generateCode(digits = CODE_DIGITS) {
  const length = Math.min(6, Math.max(4, Math.trunc(digits)));
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += String(randomInt(0, 10));
  }
  return code;
}

export function hashCode(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, KEY_LENGTH, SCRYPT);
  return [
    PREFIX,
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

/** `--person Nico`, `--person=nico`, `--alle`, `--status`, `--help`. */
export function parseArgs(argv) {
  const args = { mode: null, person: null, all: false, help: false };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--status") {
      args.mode = "status";
      continue;
    }
    if (arg === "--neu" || arg === "--new" || arg === "--set") {
      args.mode = args.mode ?? "neu";
      continue;
    }
    if (arg === "--alle" || arg === "--all") {
      args.all = true;
      args.mode = args.mode ?? "neu";
      continue;
    }
    if (arg === "--help" || arg === "-h" || arg === "help") {
      args.help = true;
      continue;
    }
    if (arg === "--person" || arg === "-p") {
      const value = argv[index + 1];
      if (!value || value.startsWith("-")) {
        throw new Error("Nach --person fehlt ein Name, z. B. --person Nico.");
      }
      args.person = value;
      args.mode = args.mode ?? "neu";
      index += 1;
      continue;
    }
    if (arg.startsWith("--person=")) {
      const value = arg.slice("--person=".length);
      if (!value) throw new Error("Nach --person= fehlt ein Name, z. B. --person=Nico.");
      args.person = value;
      args.mode = args.mode ?? "neu";
      continue;
    }
    if (arg === "--") continue;

    throw new Error(`Unbekannte Angabe „${arg}“. Hilfe: npm run codes:neu -- --help`);
  }

  return args;
}

function usage() {
  console.log(
    [
      "",
      "HausBoard · Familien-Codes",
      "",
      "  npm run codes:neu -- --person Nico   neuen Code für Nico setzen",
      "  npm run codes:neu -- --alle          neuen Code für alle Familienpersonen",
      "  npm run codes:status                 zeigen, wer wann einen Code bekommen hat",
      "",
      "Im Container genauso:",
      "  docker compose exec app npm run codes:neu -- --alle",
      "",
      "Der Code erscheint genau einmal auf der Konsole und wird nicht gespeichert.",
      "",
    ].join("\n"),
  );
}

function berlinTime(date) {
  return new Intl.DateTimeFormat("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function roleLabel(role) {
  return role === "ADMIN" ? "Admin" : "Familie";
}

/** Personen, die sich mit einem Familien-Code anmelden können. */
function familyPeople(prisma) {
  return prisma.person.findMany({
    where: { role: { in: ["ADMIN", "FAMILY"] } },
    orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
  });
}

async function pickPeople(prisma, args) {
  const all = await familyPeople(prisma);
  if (all.length === 0) {
    throw new Error("Keine Familienpersonen in der Datenbank. Erst den Seed laufen lassen.");
  }
  if (args.all) return all;

  const wanted = (args.person ?? "").trim();
  if (!wanted) {
    throw new Error("Bitte --person <Name> oder --alle angeben. Hilfe: npm run codes:neu -- --help");
  }

  const needle = wanted.toLowerCase();
  const exact = all.filter(
    (person) => person.id.toLowerCase() === needle || person.name.toLowerCase() === needle,
  );
  if (exact.length === 1) return exact;

  const partial = all.filter(
    (person) =>
      person.name.toLowerCase().startsWith(needle) || person.id.toLowerCase().startsWith(needle),
  );
  if (partial.length === 1) return partial;
  if (partial.length > 1) {
    throw new Error(
      `„${wanted}“ passt auf mehrere: ${partial.map((person) => person.name).join(", ")}. Bitte genauer angeben.`,
    );
  }

  throw new Error(
    `Keine Person „${wanted}“. Bekannt: ${all.map((person) => `${person.name} (${person.id})`).join(", ")}`,
  );
}

async function status(prisma) {
  const people = await familyPeople(prisma);
  const open = await prisma.session.count({ where: { role: { not: "GUEST" } } });

  console.log("");
  console.log("HausBoard · Familien-Codes (Codes selbst werden nie angezeigt)");
  console.log("");

  for (const person of people) {
    const when = person.codeSetAt ? berlinTime(person.codeSetAt) : null;
    const state = !person.codeHash
      ? "noch nie gesetzt – Anmelden nicht möglich"
      : when
        ? `gesetzt am ${when} Uhr`
        : "gesetzt, Zeitpunkt unbekannt";
    console.log(`  ${person.name.padEnd(12)} ${roleLabel(person.role).padEnd(7)} ${state}`);
  }

  console.log("");
  console.log(`  Angemeldete Familiengeräte: ${open}`);
  console.log("  Neuen Code setzen: npm run codes:neu -- --person <Name>");
  console.log("");
}

async function issue(prisma, args) {
  const targets = await pickPeople(prisma, args);
  const fresh = [];

  for (const person of targets) {
    const code = generateCode(CODE_DIGITS);
    await prisma.person.update({
      where: { id: person.id },
      data: { codeHash: hashCode(code), codeSetAt: new Date() },
    });
    // Neuer Code = alte Geräte dieser Person sind abgemeldet.
    await prisma.session.deleteMany({ where: { personId: person.id } });
    fresh.push({ name: person.name, code });
  }

  const width = Math.max(...fresh.map((entry) => entry.name.length));

  console.log("");
  console.log("HausBoard · neue Familien-Codes");
  console.log("Jetzt notieren – sie erscheinen nur dieses eine Mal, gespeichert ist nur der Hash.");
  console.log("");
  for (const entry of fresh) {
    console.log(`  ${entry.name.padEnd(width)}  ${entry.code}`);
  }
  console.log("");
  console.log(
    fresh.length === 1
      ? "Die bisherigen Anmeldungen dieser Person sind abgemeldet."
      : "Die bisherigen Anmeldungen dieser Personen sind abgemeldet.",
  );
  console.log(
    "Code verloren? Neuen setzen: npm run codes:neu -- --person <Name> (überschreibt den alten).",
  );
  console.log("");
}

export async function run(argv, env = process.env) {
  const args = parseArgs(argv);

  if (args.help) {
    usage();
    return 0;
  }
  if (!args.mode) {
    usage();
    return 1;
  }
  if (!env.DATABASE_URL) {
    console.error(
      "DATABASE_URL fehlt. In der App-Umgebung ausführen, z. B. docker compose exec app npm run codes:neu -- --alle",
    );
    return 1;
  }

  const prisma = new PrismaClient();
  try {
    if (args.mode === "status") {
      await status(prisma);
    } else {
      await issue(prisma, args);
    }
    return 0;
  } catch (error) {
    console.error(`Fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

const calledDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (calledDirectly) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
