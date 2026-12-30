# HausBoard auf dem eigenen Server

Diese Anleitung ist für Menschen gedacht, die keinen Server-Alltag haben.
Alles Läuft auf einem gemieteten Linux-Server (Hetzner Cloud, Ubuntu) in drei
Containern: **Datenbank** (Postgres), **App** (HausBoard) und **Caddy**
(HTTPS davor).

Am Ende gibt es eine Adresse wie `https://167-233-173-198.sslip.io`, die auf
Fernseher und Handy im Haus funktioniert – ohne Freebuff, ohne Vorschau-Link.

---

## 1. Einrichten (einmal)

Im Hetzner-Konto den Server `SmartHome` öffnen, oben auf **Konsole** gehen und
diesen Block einfügen (er fragt nichts, er macht alles):

```bash
curl -fsSL https://raw.githubusercontent.com/nicofafaf/hausboard/main/deploy/install.sh | sudo bash
```

Das Script:

1. installiert Docker aus dem offiziellen Repository,
2. holt den Code nach `/opt/hausboard`,
3. legt `/opt/hausboard/.env` an und erzeugt dabei zwei Geheimnisse
   (Datenbank-Passwort, `SESSION_SECRET`),
4. baut und startet die Container,
5. wartet, bis `https://<adresse>/api/health` antwortet, und zeigt die Adresse.

Dauert beim ersten Mal einige Minuten. Ein zweiter Aufruf ist ein **Update**
(siehe Abschnitt 4); die `.env` wird dabei nie überschrieben.

> Ohne eigene Domain nimmt das Script automatisch die Server-IP in der Form
> `167-233-173-198.sslip.io`. Das ist eine echte, öffentliche Adresse; Caddy
> holt sich dafür ein normales Let's-Encrypt-Zertifikat.

### Vorher trocken anschauen

```bash
HAUSBOARD_DRY_RUN=1 sudo bash deploy/install.sh
```

Zeigt nur, was passieren würde – es wird nichts installiert oder gestartet.

---

## 2. Erster Login

Beim allerersten Start legt HausBoard Personen, Bereiche, Aufgaben, Quizfragen
und Wer-bin-ich-Begriffe an. Jede Person bekommt dabei einen **fünfstelligen
Startcode**. Diese Codes stehen **nur einmal** im Log:

```bash
cd /opt/hausboard
docker compose logs app | grep -A6 "Familien-Codes"
```

Beispiel:

```
Familien-Codes – jetzt notieren, gespeichert ist nur der Hash:
  Nico: 24833
  Selina: 56973
  Lukas: 31716
```

Mit dem Code der Admin-Person (Nico) auf der Startseite anmelden. Danach unter
**`/verwaltung`** für alle eigene Codes setzen – die Startcodes sind danach
ungültig.

### Codes neu setzen – auch wenn das Log weg ist

Die Startcodes stehen nur im Log des **ersten** Starts. Wird der Container neu
gebaut, ist dieses Log weg – und die Codes selbst sind nicht mehr zu retten:
In der Datenbank liegt nur ein Hash, auch wir können sie nicht auslesen. Neue
Codes setzt man deshalb direkt im laufenden Container, ohne Anmeldung:

```bash
cd /opt/hausboard

# für eine Person
docker compose exec app npm run codes:neu -- --person Nico

# für alle Familienpersonen auf einmal
docker compose exec app npm run codes:neu -- --alle
```

Der neue Code erscheint **genau einmal** auf der Konsole – nie in einer Datei,
nie im App-Log. Wer ihn verliert, setzt einfach noch einmal einen neuen; der
alte wird dabei ungültig und die bisherigen Geräte dieser Person sind
abgemeldet.

Nur nachsehen, wer wann einen Code bekommen hat (ohne den Code selbst):

```bash
cd /opt/hausboard
docker compose exec app npm run codes:status
```

`--person` nimmt den Namen (auch klein geschrieben) oder die Kennung, und es
reicht der Anfang: „Nico“ oder „nic“. Passt eine Angabe auf mehrere Personen,
sagt das Script das und ändert nichts.

> Derselbe Weg funktioniert auf dem eigenen Rechner: `npm run codes:neu --
> --person Nico`, solange die `.env` mit `DATABASE_URL` vorhanden ist.

**Verwaltungszugang vergessen?** Wer den Admin-Code verliert, setzt ihn mit
`--person Nico` neu und kommt damit wieder in `/verwaltung` hinein.

Wer gar nicht mehr hineinkommt, kann die Anmeldung von außen prüfen:

```bash
cd /opt/hausboard
docker compose logs app | grep -A6 "Familien-Codes"   # nur beim ersten Start gefüllt
docker compose exec app node -e 'fetch("http://127.0.0.1:3000/api/health").then(r=>{console.log(r.status);return r.text()}).then(console.log)'
```

Hilft das nicht, bleibt der Weg über die Datenbank: `docker compose exec db
psql -U hausboard -d hausboard` und dort zum Beispiel
`SELECT id, name, role FROM "Person";` – Codes selbst lassen sich dort nicht
auslesen (nur der Hash ist gespeichert), sie werden in `/verwaltung` neu
vergeben.

---

## 3. Alltag

Immer im Ordner `/opt/hausboard` arbeiten:

```bash
cd /opt/hausboard

docker compose ps              # was läuft?
docker compose logs -f app     # Live-Log der App (Strg+C beendet nur das Mitlesen)
docker compose restart app     # App neu starten
docker compose restart         # alles neu starten
docker compose down            # alles stoppen (Daten bleiben)
docker compose up -d           # wieder starten
```

Nach einem Server-Neustart starten die Container von selbst wieder
(`restart: unless-stopped`).

Prüfen, ob alles gesund ist:

```bash
curl -s https://167-233-173-198.sslip.io/api/health
# {"status":"ok","app":"ok","db":"ok", ...}
```

Antwortet die Adresse mit `503`, steht die Datenbank noch nicht oder ist voll.

---

## 4. Update einspielen

```bash
curl -fsSL https://raw.githubusercontent.com/nicofafaf/hausboard/main/deploy/install.sh | sudo bash
```

Oder lokal, wenn das Repo schon da ist:

```bash
sudo bash /opt/hausboard/deploy/install.sh
```

Das Script aktualisiert den Code, baut die App neu und startet sie neu.
Datenbank und `.env` bleiben unangetastet; neue Datenbank-Felder werden
automatisch ergänzt. Der Seed läuft **nur**, wenn die Datenbank leer ist.

---

## 5. Wo die Daten liegen

- **Datenbank:** im Docker-Volume `hausboard_db-data`
  (auf der Platte unter `/var/lib/docker/volumes/hausboard_db-data/`).
  Sie überlebt Neustarts, Updates und `docker compose down`.
- **HTTPS-Zertifikate:** Volume `hausboard_caddy-data`.
- **Einstellungen und Geheimnisse:** `/opt/hausboard/.env` (nur für root lesbar).

Ein `docker compose down -v` löscht die Volumes – **nicht** benutzen, außer man
will wirklich alles verlieren.

**Alles auf einem Server:** App und Datenbank laufen als Container auf demselben
gemieteten Hetzner-Server (Standort des Servers, z. B. Nürnberg) und sprechen
sich nur über das interne Compose-Netz auf `db:5432` an. Es gibt keine getrennte
Datenbank bei einem anderen Anbieter; damit liegen App und Datenbank immer in
derselben Region. Die App hält höchstens 10 Datenbankverbindungen
(`connection_limit=10` in `docker-compose.yml`), die Datenbank erlaubt 100.

---

## 6. Backup und Zurückspielen

**Sicherung ziehen** (läuft im laufenden Betrieb, ohne Ausfall):

```bash
cd /opt/hausboard
docker compose exec -T db pg_dump -U hausboard -d hausboard \
  | gzip > ~/hausboard-$(date +%F).sql.gz
ls -lh ~/hausboard-*.sql.gz
```

Die Datei kann man auf den eigenen Rechner kopieren (z. B. mit `scp`) oder in
eine Cloud-Ablage legen. Einmal pro Woche reicht.

**Zurückspielen** (überschreibt die aktuellen Daten!):

```bash
cd /opt/hausboard
docker compose stop app
gunzip -c ~/hausboard-2026-12-06.sql.gz \
  | docker compose exec -T db psql -U hausboard -d hausboard
docker compose start app
```

---

## 7. Eigene Domain statt sslip.io

1. Bei der Domain-Verwaltung einen **A-Eintrag** auf `167.233.173.198` setzen
   (für `www` zusätzlich einen CNAME oder A-Eintrag).
2. Auf dem Server in `/opt/hausboard/.env` die Zeile ändern:

   ```bash
   sudo nano /opt/hausboard/.env
   # DOMAIN=haus.example.de
   ```

3. Neu starten, damit Caddy das neue Zertifikat holt:

   ```bash
   cd /opt/hausboard
   sudo docker compose up -d
   ```

Mehr ist nicht nötig – die Domain steht nur an dieser einen Stelle. Ports 80
und 443 müssen von außen erreichbar sein (bei Hetzner standardmäßig offen;
eine aktive `ufw`-Firewall öffnet das Script selbst).

---

## 8. Wenn etwas klemmt

| Symptom | Erste Hilfe |
| --- | --- |
| Adresse lädt nicht | `docker compose ps` – laufen `db`, `app`, `caddy`? |
| `503` bei `/api/health` | `docker compose logs db` – Datenbank startet noch oder Volume fehlt |
| „Zertifikat“-Warnung im Browser | DNS prüfen (`dig +short deine-domain`), Ports 80/443 offen? `docker compose logs caddy` |
| App startet nicht | `docker compose logs app` – dort steht z. B. „SESSION_SECRET fehlt“ |
| Alles neu bauen | `docker compose up -d --build --force-recreate` |
| Login-Code vergessen | `docker compose exec app npm run codes:neu -- --person Nico` (Abschnitt 2) |

Logs werden nicht ins Unendliche wachsen: Docker rotiert sie (Standard:
10 MB pro Container). Wer mehr braucht, kann in `docker-compose.yml` unter
`logging` nachjustieren.

---

## 9. Was das Script im Einzelnen macht

`deploy/install.sh` ist absichtlich wiederholbar (idempotent):

- **Docker:** prüft `docker compose version`; fehlt es, wird der offizielle
  Docker-Schlüssel und das Repository für Ubuntu eingerichtet und
  `docker-ce`, `containerd`, `buildx`, `compose-plugin` installiert.
- **Code:** existiert `/opt/hausboard/.git`, wird `fetch` + `reset --hard` auf
  `origin/main` gemacht, sonst geklont.
- **`.env`:** existiert sie, bleibt sie unangetastet (nur ein ausdrücklich
  gesetztes `DOMAIN=` wird eingetragen). Sonst wird sie mit
  `openssl rand -hex 24` (Postgres) und `openssl rand -hex 32`
  (`SESSION_SECRET`) neu geschrieben, Rechte `600`.
- **Start:** `docker compose config` als Sicherheitsnetz, dann
  `docker compose up -d --build --remove-orphans`.
- **Healthcheck:** bis zu 5 Minuten `https://<DOMAIN>/api/health`; danach
  Adresse und Log-Hinweis.

Fehlt in der `.env` ein Pflichtwert, bricht schon `docker compose` mit einer
klaren Meldung ab – es gibt keine stillen Standardpasswörter. Dasselbe gilt
für die App: Ohne `DATABASE_URL` oder (im Betrieb) ohne `SESSION_SECRET`
startet sie nicht und schreibt den Grund ins Log.

---

## 10. Abfuhrtermine aktualisieren

Die Termine kommen aus dem Abfallkalender des Landkreises (abfall.io). Dafür
kommen einmalig drei Werte in die `.env`:

```bash
sudo nano /opt/hausboard/.env
# ABFALL_API_KEY=...      der Schlüssel der Abfuhrtermine-Seite
# ABFALL_ORT=Neckarsulm
# ABFALL_STRASSE=Rathausstraße
# ABFALL_HAUSNUMMER=Alle Hausnummern   (optional, das ist die Vorgabe)
```

Danach die Container einmal neu starten, damit die App die Werte sieht:
`docker compose up -d`. Dann im Ordner `/opt/hausboard`:

```bash
# 1. Termine holen – schreibt nur data/abfall-neckarsulm.json, nichts in die Datenbank
docker compose exec app node scripts/abfall-holen.mjs

# 2. Termine übernehmen – wiederholbar, entfallene Termine werden nur inaktiv
docker compose exec app node scripts/abfall-import.mjs
```

Der Import meldet, wie viele Termine neu, aktualisiert und inaktiv sind. Ein
zweiter Lauf ändert nichts mehr. Der Müllplan in der App zeigt die Termine
danach von selbst; „Rausgestellt“ und „wieder reingeholt“ bleiben erhalten,
weil kein Termin gelöscht wird.

Läuft der Abruf mit „Key abgelehnt“, ist `ABFALL_API_KEY` veraltet. Einen
frischen findet man auf der Abfuhrtermine-Seite des Landkreises im
Netzwerk-Tab des Browsers (Aufruf an `api.abfall.io`).
