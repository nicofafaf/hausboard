# PWA-Geräteprotokoll (am echten Handy)

Formular für den echten Durchlauf am iPhone und am Android-Handy.
Zeitbedarf: **20 Minuten** (Vorbereitung 3 min, iPhone 7 min, Android 7 min,
Abgleich 3 min). Die ausführliche Fassung mit denselben Schritten steht in
`docs/pwa-pruefung-ergebnis.md` („Geräte-Checkliste in 20 Minuten“).

Was das Prüfskript `scripts/w9-p2-check.mjs` in der Chromium-Emulation misst,
steht dort unter „Was das Skript misst“. Dieses Protokoll gilt nur für den
echten Durchlauf am Gerät. Ohne Eintrag hier gilt nichts als „am Gerät
getestet“ – alle Tabellen unten sind offen.

> **Trockenlauf (W13 P4):** Ablauf und Zeitboxen wurden am Schreibtisch
> durchgegangen und an den Schritten unten geprüft. Dabei wurden **keine**
> Messwerte erhoben und **kein** Gerät getestet; alle Werte bleiben
> „— (offen)“ und `docs/pwa-geraetemessungen.json` bleibt `messungen: {}` bis
> zum echten Durchlauf.

## Ablauf in 20 Minuten

### Vorbereitung (3 min, einmal am Rechner)

1. Zwei Geräte bereitlegen: iPhone (Safari) und Android (Chrome), beide mit
   Netz. Prüfen, dass auf beiden https://hausnsu.de im Browser lädt.
2. Rollout für G8 und G9 vorbereiten: Eine zweite Person (oder ein Terminal)
   muss innerhalb der Prüfung **zweimal** eine neue Fassung auf
   `https://hausnsu.de` ausrollen können (z. B. zwei neue Builds mit erhöhtem
   Cache-Namen in `public/sw.js`). Der Rollout muss vor dem Tippen fertig sein.
   Geht das nicht, werden G8 und G9 **NZ** und später nachgeholt.
3. `node scripts/w9-p2-check.mjs` starten und das Datum des Skriptlaufs
   notieren (heute, Format JJJJ-MM-TT). Der Lauf dauert etwa 1–2 Minuten –
   er kann laufen, während du die Geräte installierst und die Kopf-Tabelle
   ausfüllst. Das Datum brauchst du beim Abgleich.
   Protokoll: `docs/pwa-pruefung-ergebnis.md`.
4. Kopf-Tabelle unten für beide Geräte ausfüllen: Datum, Modell, Version,
   Browser/Installationsart, Testperson, Uhrzeit Beginn/Ende. Wichtig für den
   Abgleich: In der Spalte **Gerät** muss „iPhone“ (oder „iPad“/„iOS“) bzw.
   „Android“ stehen, z. B. „iPhone 15“ und „Pixel 8 / Android“ – das Skript
   ordnet die Einträge nur daran zu. Uhrzeit Beginn / Ende beim Start bzw.
   am Schluss nachtragen.

### Prüfung am Gerät (je 7 min: iPhone, dann Android)

Jede Zeile G1–G10 einmal am iPhone und einmal am Android durchgehen. Kurz
tippen, kurz schauen, Ergebnis in die passende Tabelle eintragen:
**B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB den Abweichungstext kurz dazuschreiben (was hast du getippt, was war
zu sehen). Die 7 Minuten je Gerät sind mit den Zeiten unten gut 4 Minuten
Prüfschritte (4 min 10 s) plus knapp 3 Minuten Reserve für Installieren und
Wartezeiten.

| Zeile | Zeit | Was du tippst | Was du sehen musst |
|---|---|---|---|
| G1 | 60 s | `https://hausnsu.de` im Browser öffnen, anmelden. iPhone: Teilen-Symbol → „Zum Home-Bildschirm“ → Hinzufügen. Android: Menü (drei Punkte) → „App installieren“ (oder „Zum Startbildschirm hinzufügen“). Dann die App über das neue Symbol öffnen. | Eigenes Fenster ohne Adressleiste, angemeldet. |
| G2 | 15 s | In der App die Startseite ansehen (`https://hausnsu.de/`). | Aufgaben und Navigation sind da, nichts bleibt leer oder lädt endlos. |
| G3 | 15 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`), warten bis die Liste da ist. Danach die App einmal schließen (App-Umschalter: iPhone vom unteren Rand nach oben wischen und App hochwischen, Android vom unteren Rand nach oben wischen und App wegwischen) und über das Symbol neu öffnen. | Einkaufsliste ist sichtbar; nach dem Neustart ist die Startseite wieder da (jetzt vom Service Worker geladen). |
| G4 | 20 s | Flugmodus einschalten: iPhone Kontrollzentrum (vom oberen rechten Rand wischen) → Flugzeug-Symbol; Android Schnelleinstellungen (von oben wischen) → Flugzeug-Symbol. App ganz schließen und über das Symbol neu öffnen. | Start zeigt letzten Stand oder ruhige Seite „Offline – Kein Netz …“. Kein Browser-Fehlerbild. |
| G5 | 20 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). | Zuletzt geladene Liste bleibt sichtbar, oben der Streifen „Offline – letzter Stand“. Kein leerer Bildschirm. |
| G6 | 20 s | In der App einen Artikel abhaken. | Haken reagiert ruhig, keine Fehlermeldung. Stand wird offline nicht gespeichert. |
| G7 | 20 s | Flugmodus ausschalten (gleiche Stelle wie in G4). App neu laden (herunterziehen oder schließen und öffnen). | Aktueller Stand erscheint, Offline-Streifen ist weg. |
| G8 | 40 s | App geöffnet lassen. Zweite Person rollt **neue Fassung 1** aus (neuer Build, Cache-Name erhöht). Bis 15 s warten. Erscheint das Banner nicht: App schließen, online neu öffnen, wieder bis 15 s warten. Dann auf „Später“ tippen. | Banner „Neue Fassung bereit.“ mit „Neu laden“ und „Später“. Nach „Später“: Banner weg, Seite lädt nicht neu (gleicher Stand). |
| G9 | 30 s | Zweite Person rollt **neue Fassung 2** aus (wieder ein neuer Build). Bis 15 s warten, dann auf „Neu laden“ tippen. | Banner erscheint erneut. Nach „Neu laden“: Seite lädt neu, neue Fassung aktiv, Banner weg. |
| G10 | 10 s | Solange eine neue Fassung bereitsteht (z. B. während der 15 s Wartezeit in G8/G9): auf Fernseher oder Rechner `https://hausnsu.de/tv` öffnen und die Seite einige Sekunden offen lassen. | TV zeigt keinen Update-Hinweis. |

Fehlt die Möglichkeit für G8/G9 (keine neue Fassung verfügbar), trägst du
**NZ** mit kurzem Grund ein und holst die beiden Zeilen später nach. G10
trägst du **NZ** ein, wenn in dem Moment kein Fernseher/Rechner mit `/tv`
bereitsteht. Gilt eine Zeile als **NB** (z. B. Banner erscheint auch nach
Neustart nicht, App startet nicht am Symbol, Offline-Seite fehlt), schreibst
du den Abweichungstext in die Tabelle und trägst ihn beim Abgleich in die
JSON-Datei ein.

### Abgleich (3 min, am Rechner)

`npm run messkarte:pruefen` ist Pflichtschritt vor jeder Veröffentlichung und läuft bei `npm run check:wellens` automatisch zu Beginn mit; ein roter Stand bricht den Prüflauf ab. Der Befehl prüft die Datei
`docs/pwa-geraetemessungen.json` gegen dieses Protokoll und listet alle noch
offenen Werte G1–G10 je Gerät auf. Der Befehl verändert nichts und trägt keine
Werte ein; G1–G10 am iPhone bleibt bei Nico.

1. Beide Tabellen unten vollständig ausfüllen: jede Zeile G1–G10 braucht
   Datum (JJJJ-MM-TT), Gerät (mit „iPhone“ bzw. „Android“), Version
   (iOS-/Android-Version oder Browser) und Ergebnis (B / NB / NZ).
2. Bei NB oder Abweichung den Text in die Spalte „Abweichung“ schreiben und
   zusätzlich in `docs/pwa-geraetemessungen.json` unter
   `messungen.G4 = [{ datum, geraet, version, ergebnis, abweichung }]`
   eintragen (Schlüssel ist die Zeile, z. B. `"G4"`; `ergebnis` groß
   schreiben: `B`, `NB` oder `NZ`; `abweichung` bei B leer lassen oder `""`).
3. In `docs/pwa-geraetemessungen.json` unter `abgleich` die drei Fragen aus
   „Abgleich mit dem Skript-Protokoll“ eintragen:
   `abweichend` („ja“ oder „nein“), `zeile` (z. B. „G5“, sonst leer) und
   `skriptDatum` (Datum des Skriptlaufs, Format JJJJ-MM-TT).
   Regeln des Skripts: `abweichend: "ja"` braucht eine Zeile G1–G10 **und**
   einen Abweichungseintrag in `messungen`; `abweichend: "nein"` darf keinen
   Abweichungseintrag haben. Beides anders eingetragen ergibt rot.
4. `node scripts/w9-p2-check.mjs` erneut laufen lassen: die Prüfpunkte
   „Abweichung G1“…„Abweichung G10“, „Geräteprotokoll iPhone vollständig“,
   „Geräteprotokoll Android vollständig“ und „Abgleich mit dem Skript-Protokoll“
   prüfen deine Einträge. Ohne Eintrag bleibt alles grün mit dem Hinweis
   „nicht am Gerät getestet“. Nach einem Eintrag müssen für jedes Gerät alle
   zehn Zeilen vollständig sein, sonst wird der Vollständigkeits-Punkt rot.

`docs/pwa-geraetemessungen.json` enthält keine Messwerte, solange nichts
getestet ist (`messungen: {}`). Ein Eintrag dort heißt: am Gerät geprüft,
Ergebnis siehe `ergebnis` und `abweichung`. Das Skript zählt 13 vorbereitete
Geräte-Prüfpunkte (10 Abweichungen + 2 Vollständigkeiten + 1 Abgleich); mit den
17 Browser-Prüfungen sind es 30 Prüfpunkte.

## Ein Wert in unter 2 Minuten (Kurzstrecke)

Ziel: **genau ein Wert** (G1) ist am iPhone in 1:30 Uhr eingetragen und geprüft.
Vorher: Rechner mit dem Projektordner offen, Handy mit Netz, Datum und Gerät
notiert. Die Uhrzeiten sind Zeitmarken für den Ablauf, keine Messwerte.

| Zeit | Schritt | Was du tust |
|---|---|---|
| 0:00 | Start | Handy entsperren, Safari öffnen, `https://hausnsu.de` aufrufen und anmelden. |
| 0:20 | Messen | Teilen-Symbol (Quadrat mit Pfeil) → „Zum Home-Bildschirm“ → „Hinzufügen“ → Symbol „HausBoard“ antippen. Siehst du ein eigenes Fenster ohne Adressleiste und bist angemeldet? Dann `ergebnis` = `B`, sonst `NB`. |
| 1:00 | Eintragen | In `docs/pwa-geraetemessungen.json` unter `"messungen": {}` den ersten Eintrag einsetzen: `"G1": [ { "datum": "JJJJ-MM-TT", "geraet": "iPhone <Modell>", "version": "iOS <Version>", "ergebnis": "<B|NB|NZ>", "abweichung": "<bei B/NZ leer, bei NB kurzer Text>" } ]`. Die spitzen Klammern sind Platzhalter, keine echten Werte. |
| 1:30 | Prüfen | Im Projektordner `node -e "JSON.parse(require('fs').readFileSync('docs/pwa-geraetemessungen.json','utf8')); console.log('JSON ok')"` ausführen. Steht „JSON ok“, ist der Wert fertig eingetragen. |

Achtung: `node scripts/w9-p2-check.mjs` erwartet für ein Gerät, sobald eine
Zeile eingetragen ist, alle zehn Zeilen G1–G10. Der Vollständigkeits-Punkt
bleibt bis dahin rot. Für die Kurzstrecke reicht deshalb genau dieser eine
Eintrag; die übrigen neun Zeilen folgen mit der Messkarte unten. Der Abgleich
(`abgleich`) kommt zuletzt.

## Messkarte: in 5 Minuten zum ersten Wert

Es gibt **keine Zahlenfelder** in `docs/pwa-geraetemessungen.json`. Ein
„Wert“ ist immer das Ergebnis **B**, **NB** oder **NZ** mit Datum, Gerät und
Version. Ladezeiten oder Sekunden werden hier nicht verlangt und nicht
eingetragen. Nichts schätzen: nur eintragen, was du am Gerät gesehen hast.

So ist der erste Eintrag in wenigen Minuten fertig:

1. **Vorbereiten (1 min):** Handy mit Netz nehmen, `https://hausnsu.de` im
   Browser öffnen und anmelden. Datum (JJJJ-MM-TT), Modell, Systemversion und
   Browser notieren.
2. **G1 messen (1 min):** Seite über Teilen → „Zum Home-Bildschirm“
   (iPhone) bzw. Menü → „App installieren“ (Android) installieren. App über
   das neue Symbol öffnen. Siehst du ein eigenes Fenster ohne Adressleiste und
   bist du angemeldet? Dann ist das Ergebnis `B`, sonst `NB`.
3. **Eintragen (2 min):** In `docs/pwa-geraetemessungen.json` unter
   `messungen` den Schlüssel `"G1"` mit einem Eintrag anlegen (Kopiervorlage
   unten). `geraet` muss „iPhone“ bzw. „Android“ enthalten, z. B.
   `"iPhone 15"` oder `"Pixel 8 / Android"`. Speichern.
4. **Prüfen (30 s):** Im Projektordner `node -e
   "JSON.parse(require('fs').readFileSync('docs/pwa-geraetemessungen.json','utf8'));
   console.log('JSON ok')"` ausführen. Erst dann weiter mit G2.

Wichtig: Sobald du eine Zeile eines Geräts eingetragen hast, erwartet
`node scripts/w9-p2-check.mjs` für dieses Gerät **alle zehn Zeilen G1–G10**.
Bis dahin bleibt der Vollständigkeits-Punkt rot – das ist gewollt und kein
Fehler. Trage deshalb erst alle zehn Zeilen eines Geräts ein und starte das
Skript dann. Der Abgleich (`abgleich`) kommt zuletzt.

## Messkarte G1–G10: was du tust und was du einträgst

Für jede Zeile: Ergebnis in die Tabelle unten schreiben **und** in
`docs/pwa-geraetemessungen.json` unter `messungen.G…` als Listeneintrag
ablegen. Ein Gerät, das nicht geprüft wurde, bekommt keinen Eintrag.
Jede Zeile hat höchstens vier Schritte. `B` = genau wie beobachtet beschrieben,
`NB` = Abweichung (kurz aufschreiben), `NZ` = nicht prüfbar (Grund nur in die
Tabelle/Notizen, `abweichung` in JSON leer).

| Zeile | Schritte am Gerät (tippen) | B / NB / NZ | Feld in der JSON |
|---|---|---|---|
| G1 | 1. `https://hausnsu.de` öffnen, anmelden. 2. iPhone: Teilen → „Zum Home-Bildschirm“ → „Hinzufügen“; Android: Menü → „App installieren“. 3. App über das neue Symbol öffnen. | Eigenes Fenster ohne Adressleiste, angemeldet → `B`; sonst `NB`. | `messungen.G1[] = { datum, geraet, version, ergebnis, abweichung }` |
| G2 | 1. In der App `https://hausnsu.de/` öffnen. 2. 15 s warten. | Aufgaben und Navigation da, nichts leer oder endlos ladend → `B`; sonst `NB`. | `messungen.G2[]` |
| G3 | 1. In der App zu `https://hausnsu.de/einkauf`, warten. 2. App schließen (App-Umschalter). 3. Über das Symbol neu öffnen. | Liste war da; nach Neustart erscheint die Startseite → `B`; sonst `NB`. | `messungen.G3[]` |
| G4 | 1. Flugmodus an (iPhone: Kontrollzentrum → Flugzeug; Android: Schnelleinstellungen → Flugzeug). 2. App schließen, über das Symbol öffnen. | Letzter Stand oder „Offline – Kein Netz …“, kein Browser-Fehlerbild → `B`; sonst `NB`. | `messungen.G4[]` |
| G5 | 1. In der App zu `https://hausnsu.de/einkauf`. | Liste bleibt sichtbar, oben „Offline – letzter Stand“ → `B`; leerer Bildschirm oder Streifen fehlt → `NB` (in `abweichung` nennen). | `messungen.G5[]` |
| G6 | 1. In der App einen Artikel abhaken. | Haken reagiert ruhig, keine Fehlermeldung, offline nicht gespeichert → `B`; sonst `NB`. | `messungen.G6[]` |
| G7 | 1. Flugmodus aus. 2. App neu laden (herunterziehen oder schließen/öffnen). | Aktueller Stand da, Offline-Streifen weg → `B`; sonst `NB`. | `messungen.G7[]` |
| G8 | 1. App offen lassen. 2. Zweite Person rollt neue Fassung 1 aus (Cache-Name in `public/sw.js` erhöht). 3. Bis 15 s warten; kein Banner: App schließen/neu öffnen/warten. 4. „Später“ tippen. | Banner „Neue Fassung bereit.“ mit „Neu laden“/„Später“; danach Banner weg, kein Neuladen → `B`; sonst `NB`. Keine neue Fassung → `NZ`. | `messungen.G8[]` |
| G9 | 1. Zweite Person rollt neue Fassung 2 aus. 2. Bis 15 s warten. 3. „Neu laden“ tippen. | Banner erneut da; danach neu geladen, neue Fassung aktiv, Banner weg → `B`; sonst `NB`. Keine zweite Fassung → `NZ`. | `messungen.G9[]` |
| G10 | 1. Während der 15 s aus G8/G9 auf TV/Rechner `https://hausnsu.de/tv` öffnen. 2. Einige Sekunden offen lassen. | Kein Update-Hinweis am TV → `B`; Hinweis sichtbar → `NB`, Text nennen. Kein TV/Rechner → `NZ`. | `messungen.G10[]` |

Format für alle Zeilen: `datum` `JJJJ-MM-TT`; `geraet` Text, der „iPhone“ oder
„Android“ enthält (z. B. `iPhone 15`, `Pixel 8 / Android`); `version` z. B.
`iOS 18.1`, `Android 15` oder Browser; `ergebnis` `B`, `NB` oder `NZ`;
`abweichung` bei `B` und `NZ` `""`, bei `NB` kurzer Text. `NZ` nur mit leerem
`abweichung`.

### Vorlage: neue Geräte-Messung anlegen (Kopf)

Ein neues Gerät bekommt einen eigenen Kopf. Platzhalter in `<…>` ersetzen;
nichts erfinden, offene Felder bleiben `— (offen)`.

| Feld | Eintrag |
|---|---|
| Datum (`JJJJ-MM-TT`) | `<JJJJ-MM-TT>` |
| Gerät (Muss „iPhone“ oder „Android“ enthalten) | `<z. B. iPhone 15 oder Pixel 8 / Android>` |
| OS / Version | `<z. B. iOS 18.1 oder Android 15>` |
| Browser / Installationsart | `<Safari oder Chrome; Homescreen-PWA oder Browser-Tab>` |
| Testperson | `<Name>` |
| App-Fassung / Cache-Name (falls bekannt) | `<z. B. hausboard-shell-v4>` |
| Uhrzeit Beginn / Ende | `<HH:MM> / <HH:MM>` |

Regel für den Abgleich: In der Spalte **Gerät** muss „iPhone“ (oder
„iPad“/„iOS“) bzw. „Android“ stehen. Das Skript ordnet Einträge nur daran zu;
ohne diese Zeichen bleibt der Eintrag unzugeordnet.

### So trägst du einen Eintrag ein (Kopiervorlage)

In `docs/pwa-geraetemessungen.json` steht oben `"messungen": {}`. Für den
ersten Eintrag `messungen` so ersetzen (alle `<…>` durch deine Werte
ersetzen; die spitzen Klammern und das Beispiel sind Platzhalter):

```json
"messungen": {
  "G1": [
    {
      "datum": "<JJJJ-MM-TT>",
      "geraet": "<z. B. iPhone 15 oder Pixel 8 / Android>",
      "version": "<z. B. iOS 18.1 oder Android 15>",
      "ergebnis": "<B|NB|NZ>",
      "abweichung": "<bei B/NZ leer, bei NB kurzer Text>"
    }
  ]
}
```

Weitere Zeilen (G2–G10) genauso als eigene Schlüssel in `messungen` anlegen.
Beide Geräte kommen in **dieselbe** Liste je Zeile, z. B. `messungen.G1`
enthält zwei Einträge (iPhone und Android). Die Datei muss gültiges JSON
bleiben: keine Kommentare, kein Komma nach dem letzten Eintrag, Umlaute in
UTF-8. Danach prüfen:

```bash
node -e "JSON.parse(require('fs').readFileSync('docs/pwa-geraetemessungen.json','utf8')); console.log('JSON ok')"
```

### Abgleich eintragen (zuletzt)

Unter `abgleich` genau drei Felder ausfüllen:

| Feld | Erlaubte Werte | Wann |
|---|---|---|
| `abweichend` | `"ja"` oder `"nein"` | `"ja"`, wenn eine Zeile am Gerät anders war als das Skript-Protokoll; sonst `"nein"`. |
| `zeile` | `"G1"` bis `"G10"` oder `""` | Nur bei `"ja"`: die abweichende Zeile; sonst leer. |
| `skriptDatum` | `JJJJ-MM-TT` | Datum des Skriptlaufs `node scripts/w9-p2-check.mjs` (heute). |

Regeln des Skripts: `abweichend: "nein"` ist nur grün, wenn kein Eintrag
`NB` oder einen Abweichungstext hat. `abweichend: "ja"` braucht eine Zeile
G1–G10; ein `NB`-Eintrag bleibt trotzdem rot, bis der Fehler behoben und neu
gemessen ist. Ein `NZ` mit Grund in der Tabelle ist grün, solange in der JSON
`abweichung` leer bleibt.

## Kopf

| Feld | iPhone | Android |
|---|---|---|
| Datum (JJJJ-MM-TT) | — (offen) | — (offen) |
| Gerät (Hersteller, Modell; „iPhone“/„Android“ muss vorkommen) | — (offen) | — (offen) |
| iOS- oder Android-Version | — (offen) | — (offen) |
| Browser / Installationsart (Homescreen-PWA oder Browser-Tab) | — (offen) | — (offen) |
| Testperson | — (offen) | — (offen) |
| App-Fassung / Cache-Name (falls bekannt; sonst leer lassen) | — (offen) | — (offen) |
| Uhrzeit Beginn / Ende | — (offen) | — (offen) |

## Ergebnis je Zeile – iPhone

Ergebnis: **B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB oder NZ bitte Datum, Gerät, Version und kurze Abweichung eintragen.

| Zeile | Was geprüft wird | Datum | Gerät | Version | Ergebnis | Abweichung |
|---|---|---|---|---|---|---|
| G1 | Installieren, anmelden, App vom Symbol öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G2 | Start online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G3 | Einkauf online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G4 | Flugmodus an, Start offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G5 | Einkauf offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G6 | Offline abhaken (wird nicht gespeichert) | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G7 | Flugmodus aus, neu laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G8 | Update-Hinweis erscheint, „Später“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G9 | Zweite Fassung, „Neu laden“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G10 | TV zeigt keinen Update-Hinweis | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |

## Ergebnis je Zeile – Android

Ergebnis: **B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB oder NZ bitte Datum, Gerät, Version und kurze Abweichung eintragen.

| Zeile | Was geprüft wird | Datum | Gerät | Version | Ergebnis | Abweichung |
|---|---|---|---|---|---|---|
| G1 | Installieren, anmelden, App vom Symbol öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G2 | Start online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G3 | Einkauf online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G4 | Flugmodus an, Start offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G5 | Einkauf offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G6 | Offline abhaken (wird nicht gespeichert) | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G7 | Flugmodus aus, neu laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G8 | Update-Hinweis erscheint, „Später“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G9 | Zweite Fassung, „Neu laden“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G10 | TV zeigt keinen Update-Hinweis | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |

Gesamtergebnis: ☐ bestanden (alle Zeilen B oder NZ) ☐ nicht bestanden

## Abgleich mit dem Skript-Protokoll

Skriptlauf: `node scripts/w9-p2-check.mjs` · Protokoll: `docs/pwa-pruefung-ergebnis.md`

| Frage | Antwort | Eintrag in `pwa-geraetemessungen.json` |
|---|---|---|
| Weicht ein Gerät vom Skript ab? (ja/nein) | — (offen) | `abgleich.abweichend` |
| Welche Zeile weicht ab und wie? | — (offen) | `abgleich.zeile` (z. B. „G5“, sonst leer) |
| Skript-Protokoll vom selben Tag? (Datum) | — (offen) | `abgleich.skriptDatum` (JJJJ-MM-TT) |

## Notizen

- 
