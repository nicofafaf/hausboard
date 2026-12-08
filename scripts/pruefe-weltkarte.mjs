#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const world = JSON.parse(readFileSync(join(root, "data/world/places.json"), "utf8"));
const game = JSON.parse(readFileSync(join(root, "data/wo-liegt-was/places.json"), "utf8"));
const approved = [
  "local-laube",
  "local-bukowski",
  "local-marktplatz",
  "local-museum",
  "local-audi-forum",
  "local-stadtpark",
  "local-scheuerberg",
  "local-ballei",
  "local-scala",
  "local-schleuse-horkheim",
];
const bannedFiles = [
  "local-laube.jpg",
  "local-marstall.jpg",
  "local-shooters.jpg",
  "local-kesselhaus.jpg",
];
const errors = [];
const fail = (message) => errors.push(message);

if (world.version !== 2) fail("data/world/places.json: version muss 2 sein.");
if (!Array.isArray(world.places)) fail("data/world/places.json: places fehlt.");

const places = world.places ?? [];
const ids = places.map((place) => place.id);
if (new Set(ids).size !== ids.length) fail("Doppelte Orts-ID im kanonischen Modell.");

const byId = new Map(places.map((place) => [place.id, place]));
for (const id of approved) {
  const place = byId.get(id);
  if (!place) {
    fail(`Freigegebener Pin fehlt: ${id}.`);
    continue;
  }
  if (place.mapPin !== true) fail(`${id}: mapPin muss true sein.`);
  if (typeof place.lat !== "number" || typeof place.lon !== "number") {
    fail(`${id}: Koordinaten fehlen.`);
  }
  if (!Array.isArray(place.facts) || place.facts.length === 0) {
    fail(`${id}: facts fehlt.`);
  }
  if (!place.bestTime || !place.avoidTime) fail(`${id}: gute/schlechte Zeit fehlt.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(place.checkedAt ?? "")) {
    fail(`${id}: checkedAt fehlt oder ist ungültig.`);
  }
  if (!place.opening?.source) fail(`${id}: Quellenangabe fehlt.`);
}

for (const place of places) {
  if (place.mapPin !== true) continue;
  if (place.photoPending) {
    if (place.photo) fail(`${place.id}: Pending-Orte dürfen kein Foto tragen.`);
    if (place.credit) fail(`${place.id}: Pending-Orte dürfen keinen Credit tragen.`);
    if (JSON.stringify(place).includes("commons.wikimedia.org")) {
      fail(`${place.id}: Pending-Orte dürfen keinen Wikimedia-Nachweis tragen.`);
    }
    continue;
  }
  if (!place.photo?.src) {
    fail(`${place.id}: Foto fehlt, ist aber nicht als pending markiert.`);
    continue;
  }
  const file = join(root, "public", place.photo.src);
  if (!existsSync(file)) fail(`${place.id}: Bilddatei fehlt: ${place.photo.src}`);
  const credit = place.photo.credit;
  if (!credit?.source || !credit.license || !credit.author || !credit.url) {
    fail(`${place.id}: Bildnachweis unvollständig.`);
  }
}

const pinKeys = places
  .filter((place) => place.mapPin === true)
  .map((place) => `${place.lat},${place.lon}`);
if (new Set(pinKeys).size !== pinKeys.length) {
  fail("Zwei Pins liegen exakt auf derselben Koordinate.");
}

const weindorf = byId.get("local-weindorf");
if (!weindorf) {
  fail("local-weindorf: Eintrag fehlt.");
} else {
  if (weindorf.mapPin !== false) fail("local-weindorf: mapPin muss false sein.");
  if (weindorf.lat !== undefined || weindorf.lon !== undefined) {
    fail("local-weindorf: darf keine eigene Koordinate tragen.");
  }
  if (!String(weindorf.pinNote ?? "").includes("Marktplatz")) {
    fail("local-weindorf: pinNote fehlt.");
  }
}

const marstall = byId.get("local-marstall");
if (!marstall) {
  fail("local-marstall: interner Eintrag fehlt.");
} else {
  if (marstall.mapPin !== false) fail("local-marstall: mapPin muss false sein.");
  if (!marstall.internalOnly || !marstall.private) fail("local-marstall: intern/privat fehlt.");
  if (marstall.address !== undefined) fail("local-marstall: Adresse darf nicht im Modell stehen.");
  if (marstall.lat !== undefined || marstall.lon !== undefined) {
    fail("local-marstall: Koordinaten dürfen nicht im Modell stehen.");
  }
  if (JSON.stringify(marstall).includes("49E")) fail("local-marstall: Hausnummer leakt.");
  if (JSON.stringify(marstall).includes("Marstallstraße")) {
    fail("local-marstall: Straßenname leakt.");
  }
}

for (const place of game.places ?? []) {
  if (!place.photoPending) continue;
  if (place.credit) fail(`${place.id}: Pending-Ort in den alten Spieldaten trägt einen Credit.`);
  if (place.questionImage || place.answerImage) {
    fail(`${place.id}: Pending-Ort in den alten Spieldaten trägt ein Bild.`);
  }
}

const all = new Map([...places, ...(game.places ?? [])].map((place) => [place.id, place]));
for (const id of ["local-laube", "local-marstall", "local-shooters", "local-kesselhaus"]) {
  const place = all.get(id);
  if (!place) {
    fail(`${id}: Pending-Eintrag fehlt.`);
    continue;
  }
  if (place.photoPending !== true) fail(`${id}: photoPending muss true sein.`);
}

const oldJson = JSON.stringify(game);
for (const file of bannedFiles) {
  if (oldJson.includes(file)) fail(`Alte Spieldaten verweisen noch auf ${file}.`);
}
if (oldJson.includes('"local-marstall"')) {
  fail("Alte Spieldaten enthalten local-marstall.");
}

if (errors.length > 0) {
  console.error(`Weltkarte M1: ${errors.length} Fehler`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const pins = places.filter((place) => place.mapPin);
const pending = pins.filter((place) => place.photoPending);
console.log(
  `Weltkarte M1 ok: ${pins.length} Pins (${approved.length} freigegeben, ${pending.length} mit Foto-Platzhalter), 1 pinloser Saison-Ort, 1 interner Eintrag, ${game.places.length} alte Spielorte inkl. 2 Pending-Altorte.`,
);
