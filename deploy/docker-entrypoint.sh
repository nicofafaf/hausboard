#!/bin/sh
# Startet die App im Container: Migrationen, einmaliger Seed, dann Next.js.
# Seed läuft ausschließlich in eine leere Datenbank – bestehende Daten bleiben
# unangetastet.
set -eu

log() { printf '[hausboard] %s\n' "$*"; }

: "${DATABASE_URL:?DATABASE_URL fehlt – bitte .env prüfen}"
: "${SESSION_SECRET:?SESSION_SECRET fehlt – bitte .env prüfen}"

PRISMA="node ./node_modules/prisma/build/index.js"

# ---------- 1. Schema anlegen / fortschreiben ----------
attempt=1
until $PRISMA migrate deploy; do
  if [ "$attempt" -ge 20 ]; then
    log "Migrationen sind fehlgeschlagen. Log oben prüfen (DATABASE_URL, Postgres-Container)."
    exit 1
  fi
  log "Datenbank antwortet noch nicht (Versuch $attempt) – 3 s warten"
  attempt=$((attempt + 1))
  sleep 3
done

# ---------- 2. Seed nur, wenn niemand in der Datenbank steht ----------
count_people() {
  # shellcheck disable=SC2016 # $disconnect soll erst im Node-Script gelten
  node -e '
    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();
    prisma.person.count()
      .then((count) => { console.log(count); return prisma.$disconnect(); })
      .catch((error) => { console.error(error.message); process.exit(1); });
  '
}

people="$(count_people)"
if [ "$people" = "0" ]; then
  log "Leere Datenbank: Personen, Bereiche, Aufgaben, Quiz und Wer-bin-ich werden angelegt."
  node prisma/seed.cjs
  seeded=1
else
  log "Datenbank enthält bereits $people Personen – kein Seed, es wird nichts überschrieben."
  seeded=0
fi

# ---------- 3. Hinweis zur Anmeldung ----------
# shellcheck disable=SC2016 # $disconnect soll erst im Node-Script gelten
admin="$(node -e '
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();
  prisma.person.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { rotationOrder: "asc" } })
    .then((p) => { console.log(p ? p.name : ""); return prisma.$disconnect(); })
    .catch(() => console.log(""));
')"

log "---------------------------------------------------------------"
if [ "$seeded" = "1" ]; then
  log 'Erster Start. Die Startcodes stehen oben unter "Familien-Codes" –'
  log "jede Person bekommt einen eigenen fünfstelligen Code, gespeichert ist nur der Hash."
  log "Diese Ausgabe erscheint nur einmal. Bitte jetzt notieren."
  log "Später im Container nachlesen: docker compose logs app | grep -A6 Familien-Codes"
else
  log "Bestehende Daten – die Startcodes bleiben unverändert."
  log "Codes neu setzen: als Admin unter /verwaltung."
fi
if [ -n "${admin:-}" ]; then
  log "Verwaltung: als $admin anmelden, dann /verwaltung öffnen."
fi
log "Adresse: https://${DOMAIN:-<DOMAIN aus .env>}"
log "---------------------------------------------------------------"

exec "$@"
