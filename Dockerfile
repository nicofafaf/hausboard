# syntax=docker/dockerfile:1

# HausBoard als eigenständiger Next.js-Server (output: "standalone").
# Mehrstufig: Abhängigkeiten → Build → schlankes Laufzeit-Image ohne Quellcode.

FROM node:22-alpine AS base
# postgresql-client bringt pg_dump für die tägliche Sicherung mit.
RUN apk add --no-cache libc6-compat openssl postgresql-client
WORKDIR /app

# ---------- Abhängigkeiten für den Build ----------
FROM base AS deps
COPY package.json package-lock.json ./
# --ignore-scripts: `postinstall` ruft `prisma generate` auf, hier liegt das Schema
# noch nicht; generiert wird im Builder, wo prisma/ vorhanden ist.
RUN npm ci --ignore-scripts

# ---------- Bauen ----------
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build
# Sicherheitsnetz: Next kopiert .env-Dateien in den Standalone-Ordner; im Image
# kommen alle Werte aus der Umgebung, keine Datei mit Geheimnissen.
RUN rm -f .next/standalone/.env .next/standalone/.env.*
# Seed als ein JS-File: das Laufzeit-Image braucht kein tsx und keine Quelldateien.
RUN npx esbuild prisma/seed.ts --bundle --platform=node --format=cjs \
      --outfile=prisma/seed.cjs --external:@prisma/client

# ---------- Nur Produktions-Abhängigkeiten ----------
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---------- Laufzeit ----------
FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=prod-deps /app/node_modules ./node_modules
# Generierter Prisma-Client, Prisma-CLI + Engines für `migrate deploy`
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/data ./data
# Familien-Codes von der Konsole (`npm run codes:neu`): Skript und npm-Scripts.
# Das Skript ist bewusst reines JavaScript – im Image gibt es kein tsx.
COPY --from=builder /app/scripts/codes.mjs ./scripts/codes.mjs
# Abfuhrtermine holen und importieren – reines JavaScript, ohne tsx.
COPY --from=builder /app/scripts/abfall-holen.mjs ./scripts/abfall-holen.mjs
COPY --from=builder /app/scripts/abfall-import.mjs ./scripts/abfall-import.mjs
COPY --from=builder /app/package.json ./package.json

COPY deploy/docker-entrypoint.sh /usr/local/bin/hausboard-entrypoint.sh
RUN chmod 0755 /usr/local/bin/hausboard-entrypoint.sh \
 && mkdir -p /app/.next/cache \
 && chown -R nextjs:nodejs /app

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/hausboard-entrypoint.sh"]
CMD ["node", "server.js"]
