# Runde „TV-Fernbedienung am Handy“

Basis: `origin/freebuff/a4705c8bb083f1d747c9adb7` (994a5c4), Branch `freebuff/35a8464235276bd1605fe788`.
Auf diesem Stand gab es `/fernbedienung` noch nicht; der Bereich wurde neu gebaut und der alte
Dialog `TvStageButtons` entfernt.

## Was jetzt geht

- **Eigener Bereich TV**: Eintrag „TV“ in der unteren Leiste (Haushalt, Freund, Gast) und TV-Knopf
  oben auf der Startseite. Ein Tipp öffnet direkt `/fernbedienung`.
- **Koppeln**: Der TV zeigt sechs Ziffern (5 Minuten gültig, nur der Hash liegt in der DB, einmal
  verwendbar). Am Handy eintippen → dauerhaft gekoppelt (Cookie `hausboard_tvremote`, 180 Tage,
  httpOnly). Nach dem Koppeln oder Ablauf holt der TV selbst einen neuen Code.
- **Rechte**: Bewohner (ADMIN) dürfen immer. Familie, Freunde und Gäste nur, wenn ein Bewohner
  „Gäste dürfen steuern“ einschaltet (Setting `tv.guestControl`, Standard: gesperrt). Die Rolle
  wird bei jedem Befehl neu geprüft; gesperrte Gäste bekommen 403 `{ reason: "locked" }`.
- **Mehrere Handys**: Jedes gekoppelte Gerät darf steuern; der TV zeigt 4 s „<Name> steuert“.
- **Fernbedienung**: Live-Vorschau aus dem, was der TV selbst meldet (`POST /api/tv/remote/report`),
  Steuerkreuz mit OK, Zurück, Home, Bereichstasten (Heute, Haushalt, Haus, Müll, Essen, Spiele),
  Aufgabenliste (Tipp öffnet die Aufgabe groß am TV), Pause/Weiter, Leiser/Lauter (0–10 mit HUD),
  Bildschirm aus / „TV an“. Wischen über Vorschau oder Kreuz bewegt die Auswahl. Jeder Tipp
  antwortet sofort (Druckpunkt, leiser Klick, Vibrieren wo unterstützt). Verbindungsverlust zeigt
  einen ruhigen Hinweis; die App verbindet sich automatisch neu.
- **TV**: Neue Bühnen `haus` (bestehendes `TvHouse`) und `muell` (aus `buildWasteView`),
  Dock mit fokussierbarem Bereich, Kopplungsbadge unten rechts, „<Name> steuert“ oben links,
  Pause-Ansicht, Aufgaben-Slide, Bildschirm aus (schwarz). Poll alle 40 ms, weiche Übergänge.
  „Wochenzug“ und „Gruppenfotos“ gibt es im Projekt nicht und wurden deshalb weggelassen.

## Dateien

- Daten: `prisma/schema.prisma`, `prisma/migrations/20261222120000_tv_fernbedienung/migration.sql`
  (Modelle `TvRemote`, `TvPairCode`, `TvRemoteState`, `TvScreenReport`).
- Regeln/Server: `lib/tv/remote.ts`, `lib/tv/remoteServer.ts`.
- APIs: `app/api/tv/remote/{route,pair/route,report/route,guest/route}.ts`,
  `app/api/tv/buehne/route.ts`.
- Handy: `components/tv/TvRemote.tsx`, `app/fernbedienung/{page.tsx,layout.tsx,fernbedienung.css}`.
- TV: `components/tv/TvBuehne.tsx`, `components/tv/TvHausStage.tsx`, `app/tv/buehne/page.tsx`,
  `app/tv/buehne/buehne.css`, `lib/tv/buehne.ts`, `lib/sound/tones.ts`.
- Einstieg: `app/page.tsx`, `lib/shell/nav.ts`, `components/shell/BottomNav.tsx`;
  `components/tv/TvStageButtons.tsx` gelöscht.
- Tests: `lib/tv/remote.test.ts` (23), `lib/tv/buehne.test.ts` (8, erweitert).
- Messung: `tmp/tv-remote-e2e.mjs`, Belege in `screenshots/runde-tv-fernbedienung/` (20 Bilder +
  `messwerte.json`).

## Prüfung

- `npx tsc --noEmit`: 0
- `npm test`: 216 Testdateien, 1522 Tests, alle grün
- `npm run build`: sauber
- Playwright (`tmp/tv-remote-e2e.mjs`, echter Ablauf mit Kopplung, Rollen, zwei Handys,
  Offline/Online): Exit 0, keine `pageerror`.
  - **Reaktionszeit** Klick am Handy bis sichtbare Änderung am TV, 18 Messungen über die
    Bereichstasten: **Mittel 83,3 ms**, Median 85 ms, min 50 ms, max 104 ms – alle unter 0,3 s.
    (Messung nach einem Aufwärm-Klick; der erste Klick direkt nach dem Laden war in früheren
    Läufen einmal ~1,3 s, deshalb steht er außerhalb der Messreihe.)
  - Handy 390×844: 25 Tasten, kleinste Höhe 56 px, kleinster Text 18 px, kein Querscrollen;
    Quer 844×390 ohne Überlauf.
  - TV 1920×1080: alle sechs Bereiche kleinster Text 28 px, kein Überlauf, kein Scrollen;
    1280×720 ebenfalls ohne Scrollen, Dock einzeilig (62 px) und frei neben dem Kopplungscode.
  - Gast erlaubt → koppelt → steuert (Anna); zweites Handy (Selina) steuert gleichzeitig;
    Gast gesperrt → Hinweis „Gäste gesperrt“ und Server 403.
  - Offline → Hinweis „Keine Verbindung zum TV. Neuer Versuch läuft automatisch.“, danach
    automatisch wieder „Verbunden“.
  - Bildschirm aus → TV schwarz, Vorschau „TV ist aus“, Knopf „TV an“ weckt den TV.

## Offen

- Die Migration wurde in der Testumgebung per `prisma db push` angewandt; ein `migrate deploy`
  auf eine frische Datenbank mit voller Migrationshistorie steht noch aus.
- Der TV pollt alle 40 ms; bei sehr vielen TVs im Haushalt wäre ein Push-Kanal (SSE) sparsamer.
- Die Aufgabenliste am Handy zeigt die ersten offenen Aufgaben; Blättern/Suchen gibt es dort nicht.
