#!/usr/bin/env bash
# HausBoard – Server-Einrichtung für Ubuntu/Debian (Hetzner Cloud o. ä.).
#
#   curl -fsSL https://raw.githubusercontent.com/nicofafaf/hausboard/main/deploy/install.sh | sudo bash
#
# Erster Aufruf: Docker installieren, Code nach /opt/hausboard holen, .env mit
# erzeugten Geheimnissen anlegen, Stack bauen und starten, Healthcheck abwarten.
# Zweiter Aufruf: Code aktualisieren, neu bauen, neu starten (.env bleibt).
#
# Umgebungsvariablen (optional):
#   HAUSBOARD_REPO   Git-Adresse des Repos (Pflicht, wenn nicht Standard)
#   DOMAIN           eigene Adresse; ohne Angabe wird <ip>.sslip.io ermittelt
#   HAUSBOARD_DIR    Zielordner (Standard /opt/hausboard)
#   HAUSBOARD_BRANCH Branch (Standard main)
set -Eeuo pipefail

REPO_URL="${HAUSBOARD_REPO:-https://github.com/nicofafaf/hausboard.git}"
APP_DIR="${HAUSBOARD_DIR:-/opt/hausboard}"
BRANCH="${HAUSBOARD_BRANCH:-main}"
DOMAIN="${DOMAIN:-}"
DRY_RUN="${HAUSBOARD_DRY_RUN:-0}"

log()  { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
die()  { printf '\nFehler: %s\n' "$*" >&2; exit 1; }

trap 'printf "\nAbgebrochen in Zeile %s.\n" "$LINENO" >&2' ERR

if [ "$DRY_RUN" != "1" ]; then
  [[ "${EUID}" -eq 0 ]] || die "Bitte mit sudo starten (sudo bash install.sh)."
  command -v apt-get >/dev/null || die "Dieses Script ist für Ubuntu/Debian gedacht."
fi

export DEBIAN_FRONTEND=noninteractive

# ---------- 1. Docker ----------
install_docker() {
  if command -v docker >/dev/null && docker compose version >/dev/null 2>&1; then
    info "Docker mit Compose ist schon da – übersprungen."
    return
  fi

  log "Docker installieren (offizielles Repository)"
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg git openssl >/dev/null

  install -m 0755 -d /etc/apt/keyrings
  if [ ! -s /etc/apt/keyrings/docker.asc ]; then
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
  fi

  local codename architecture
  codename="$(. /etc/os-release && echo "${VERSION_CODENAME:-noble}")"
  architecture="$(dpkg --print-architecture)"
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu %s stable\n' \
    "$architecture" "$codename" > /etc/apt/sources.list.d/docker.list

  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
  systemctl enable --now docker
}

# ---------- 2. Code ----------
prepare_code() {
  if [ -d "$APP_DIR/.git" ]; then
    log "Vorhandenen Code in $APP_DIR aktualisieren"
    git -C "$APP_DIR" fetch --prune origin
    git -C "$APP_DIR" checkout --quiet "$BRANCH"
    git -C "$APP_DIR" reset --hard --quiet "origin/$BRANCH"
  else
    log "Code nach $APP_DIR klonen"
    mkdir -p "$(dirname "$APP_DIR")"
    rm -rf "$APP_DIR"
    git clone --quiet --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  fi
  chmod 0755 "$APP_DIR/deploy/install.sh" "$APP_DIR/deploy/docker-entrypoint.sh" 2>/dev/null || true
  # Sicherungen: der Container schreibt als uid 1001 in diesen Host-Ordner.
  mkdir -p "$APP_DIR/backups"
  chown 1001:1001 "$APP_DIR/backups" 2>/dev/null || chmod 0775 "$APP_DIR/backups"
}

# ---------- 3. Domain ----------
detect_domain() {
  local ip
  ip="$(curl -4 -fsS --max-time 10 https://api.ipify.org 2>/dev/null || true)"
  [ -n "$ip" ] || return 1
  printf '%s.sslip.io' "${ip//./-}"
}

current_domain() {
  sed -n 's/^DOMAIN=//p' "$APP_DIR/.env" 2>/dev/null | tail -1
}

# ---------- 4. .env (nur beim ersten Mal) ----------
write_env() {
  if [ -f "$APP_DIR/.env" ]; then
    log ".env existiert bereits – Geheimnisse werden nicht angefasst."
    if [ -n "$DOMAIN" ]; then
      local existing
      existing="$(current_domain)"
      if [ "$existing" != "$DOMAIN" ]; then
        log "DOMAIN in .env auf $DOMAIN setzen (Zertifikat wird neu geholt)."
        sed -i "s|^DOMAIN=.*|DOMAIN=$DOMAIN|" "$APP_DIR/.env"
      fi
    fi
    return
  fi

  if [ -z "$DOMAIN" ]; then
    DOMAIN="$(detect_domain)" || die "Öffentliche IPv4 nicht ermittelbar. Aufruf mit DOMAIN=deine.adresse noch einmal starten."
  fi

  log ".env anlegen (Postgres-Passwort und SESSION_SECRET werden erzeugt)"
  local pg_pass session_secret
  pg_pass="$(openssl rand -hex 24)"
  session_secret="$(openssl rand -hex 32)"

  umask 077
  cat > "$APP_DIR/.env" <<EOF
# HausBoard – automatisch erzeugt am $(date -Iseconds) von deploy/install.sh
# Diese Datei enthält Geheimnisse. Weder in Git noch in Chats kopieren.

# Öffentliche Adresse (Caddy holt dafür das HTTPS-Zertifikat).
DOMAIN=$DOMAIN

# Postgres im Compose-Stack.
POSTGRES_PASSWORD=$pg_pass

# Pepper für Session-Token. Ändern meldet alle Geräte ab.
SESSION_SECRET=$session_secret

# Optional: Push-Benachrichtigungen (VAPID). Leer lassen, wenn nicht genutzt.
# VAPID_PUBLIC_KEY=
# VAPID_PRIVATE_KEY=
# VAPID_SUBJECT=mailto:postfach@example.org
EOF
  chmod 600 "$APP_DIR/.env"
}

# ---------- 5. Starten ----------
start_stack() {
  log "Stack bauen und starten (kann beim ersten Mal einige Minuten dauern)"
  cd "$APP_DIR"
  docker compose config --quiet
  docker compose up -d --build --remove-orphans
}

# ---------- 6. Healthcheck ----------
wait_for_health() {
  local domain health_url
  domain="$(current_domain)"
  health_url="https://${domain}/api/health"

  log "Warte auf Healthcheck: ${health_url}"
  for _attempt in $(seq 1 60); do
    if curl -fsS --max-time 5 "$health_url" >/dev/null 2>&1; then
      info "App und Datenbank antworten."
      return 0
    fi
    sleep 5
  done

  printf '\nDer Healthcheck antwortet noch nicht. Erste Diagnose:\n' >&2
  docker compose ps >&2 || true
  docker compose logs --tail=40 app >&2 || true
  return 1
}

# ---------- Trockenlauf ----------
# HAUSBOARD_DRY_RUN=1 zeigt nur, was passieren würde: nichts wird installiert,
# geklont, geschrieben oder gestartet. Nützlich zum Nachlesen vor dem Ernstfall.
if [ "$DRY_RUN" = "1" ]; then
  log "Trockenlauf – es wird nichts verändert."
  info "1. Docker prüfen, sonst offizielles Repository einrichten und docker-ce installieren."
  info "2. Code von $REPO_URL (Branch $BRANCH) nach $APP_DIR klonen bzw. dort aktualisieren."
  if [ -f "$APP_DIR/.env" ]; then
    info "3. .env existiert bereits – Geheimnisse bleiben unverändert."
  else
    info "3. .env anlegen mit erzeugtem POSTGRES_PASSWORD und SESSION_SECRET."
  fi
  info "4. docker compose config prüfen, dann up -d --build."
  info "5. Auf https://<DOMAIN>/api/health warten und Adresse ausgeben."
  info "Domain: ${DOMAIN:-<wird aus der öffentlichen IPv4 als <ip>.sslip.io ermittelt>}"
  exit 0
fi

# ---------- Los ----------
install_docker
apt-get install -y -qq git openssl curl >/dev/null
prepare_code
write_env
start_stack

DOMAIN="$(current_domain)"

# Firewall nur anfassen, wenn sie aktiv ist.
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null 2>&1 || true
  ufw allow 443/tcp >/dev/null 2>&1 || true
  info "ufw: Ports 80 und 443 freigegeben."
fi

if wait_for_health; then
  health_note="Healthcheck: grün"
else
  health_note="Healthcheck: noch nicht grün – siehe Log oben (docker compose logs app)"
fi

cat <<EOF

============================================================
 HausBoard läuft.

   Adresse:  https://${DOMAIN}
   Ordner:   ${APP_DIR}
   ${health_note}

 Erster Start – so kommt ihr hinein:
   docker compose -f ${APP_DIR}/docker-compose.yml logs app | grep -A6 Familien-Codes

   Dort stehen die fünfstelligen Codes aller Personen (einmalig).
   Anmelden, dann als Admin unter /verwaltung eigene Codes setzen.

 Neustart:   cd ${APP_DIR} && docker compose restart
 Update:     curl -fsSL .../install.sh | sudo bash   (dieses Script erneut)
 Backup:     siehe deploy/README.md
============================================================

EOF
