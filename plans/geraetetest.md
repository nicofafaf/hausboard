# Gerätetest: Sony-TV und iPhone (Nico, ~10 Minuten)

Alles, was eine Maschine messen kann, ist geprüft (32 Prüfungen, Nachtrag 7/8). Was nur mit echter Hardware geht, steht hier. Bitte jeden Punkt einmal machen und Abweichungen mit Handyfoto melden.

Vorbereitung: TV auf **https://hausnsu.de/tv/koppeln** öffnen (Browser des Sony-TV oder HDMI-Bild). iPhone auf **https://hausnsu.de** (Safari, als Nico angemeldet). Beide im selben WLAN wie der TV.

## 1. Koppeln (10 s)

1. Am TV `/tv/koppeln` öffnen. Erwartet: großer 4-stelliger Code und QR-Code, unten der Koppel-Hinweis.
2. Am iPhone **https://hausnsu.de/fernbedienung** öffnen, Code eintippen und bestätigen (oder QR mit der iPhone-Kamera scannen → öffnet `/verbinden?code=…`).

Gut sieht so aus: Code am TV ist aus 3 m lesbar und ohne Scrollen. Das Handy landet sofort auf **https://hausnsu.de/fernbedienung/steuern** mit den Karten „Heute / Spiele / …“, oben steht „Nico“. Der TV wechselt innerhalb einer Sekunde von selbst zur Bühne (`/tv`). Kein Fehlertext, kein Neuladen nötig.

## 2. Fernbedienung und Kartenwahl (1 min)

1. Am Handy zwischen „Heute“ und „Spiele“ wischen (oder die Karte antippen). Danach eine Karte öffnen (z. B. „Spiele“) und mit „Zurück“ zurückgehen.

Gut sieht so aus: Das TV-Bild wechselt **ohne spürbare Verzögerung** (jede Eingabe deutlich unter einer halben Sekunde, auch mehrfach schnell hintereinander). Am TV erscheint bei jeder Eingabe kurz **„Nico steuert“** oben, und es verschwindet nach ein paar Sekunden von selbst. Das Handy zeigt die gerade gezeigte Karte und vibriert leicht. Keine Doppelsprünge, kein Hängenbleiben.

2. Zweites Handy (falls da): mit demselben Code koppeln. Erwartet: Nur das **zuletzt gekoppelte** Handy steuert; das andere zeigt oben „Nico steuert gerade“, seine Knöpfe sind gesperrt, und am TV reagiert nichts auf seine Eingaben.

## 3. Verbindungsabbruch (1 min)

1. WLAN am iPhone für 10 Sekunden aus, wieder an. Dann am TV: LAN/WLAN kurz trennen (10 s), wieder verbinden.

Gut sieht so aus:
- Handy: Während der Pause steht oben **„Verbindung weg. Neuer Versuch läuft automatisch.“** Es erscheint kein Absturz, die letzte Ansicht bleibt stehen. Nach dem Wiederverbinden ist der Hinweis von selbst weg, ohne Neuladen, und die Kartenwahl geht sofort wieder.
- TV: Die Seite bleibt stehen, kein Neuladen, keine Fehlermeldung. Nach der Rückkehr reagiert der TV binnen ~2 Sekunden wieder auf die Kartenwahl.
- TV aus (Standby) oder vom Netz: Das Handy zeigt nach ~4 Sekunden **„TV nicht verbunden.“** mit dem Knopf **„Neu verbinden“**. TV wieder an → Knopf drücken → nach kurzer Zeit ist der Hinweis weg. Kommt der TV von selbst zurück, verschwindet der Hinweis auch ohne Knopf.

## 4. Gäste-Sperre (2 min)

1. Zweites Handy **ohne Anmeldung** (privates Fenster oder anderes Gerät): QR-Code am TV (`/tv/koppeln`) scannen → `/verbinden?code=…` → als Gast beitreten (Name eingeben, z. B. „Gast“). Erwartet: Das Handy bleibt bei der Verbindung stehen und zeigt: **„Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“** Keine Steuerknöpfe, und am TV passiert nichts.

2. Freigeben: Am TV steht auf der Koppeln-Seite (`/tv/koppeln`) unter dem Code **„Gäste sind gesperrt“** mit dem Knopf **„Gast freigeben“** (auch mit der TV-Fernbedienung: Pfeiltasten, dann OK). In der Fernbedienung des Bewohners (Nico, unten auf der Steuerfläche) steht dieselbe Zeile **„Gäste sind gesperrt.“** mit **„Gast freigeben“**. Einmal drücken (TV oder Handy). Erwartet: Der Zustand springt auf **„Gäste dürfen steuern“** bzw. **„Gäste dürfen den TV steuern.“**, und die andere Seite zieht binnen ~3 Sekunden nach. Der Gast gibt den Code vom TV noch einmal ein – jetzt landet er auf der Fernbedienung und darf Karten wählen; am TV steht kurz „Gast steuert“.

3. Sperren: In der Bewohner-Fernbedienung (oder am TV) **„Gäste sperren“** drücken. Erwartet: **„Gäste sind gesperrt.“**, der Gast liest beim nächsten Drücken wieder „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“, und der TV bleibt stehen, wo er war.

Gut sieht so aus: Der Zustand ist an beiden Stellen gleichzeitig sichtbar und wechselt sofort (TV binnen ~3 s). Der Knopf ist am TV groß (56 px hoch, 28 px Schrift) und mit der Fernbedienung erreichbar, am Handy 44 px hoch. Ein Gast sieht den Schalter nie.

## 5. Abschluss

Am TV **https://hausnsu.de/tv** öffnen, am Handy die Fernbedienung zumachen. Erwartet: Der TV steht ruhig auf der Bühne („Heute“), kein Hinweis, kein Fehler. Das Gast-Handy bleibt gesperrt.

## Was ist ein Fehler, was nicht

- Fehler: TV reagiert später als ~1 Sekunde, „Nico steuert“ erscheint nicht, Handy bleibt nach WLAN-Verlust auf „Verbindung weg“ stehen, Gast kann steuern ohne Freigabe (oder ein Bewohner-Handy wird gesperrt), Seite muss neu geladen werden.
- Normal: Erste Eingabe nach dem Öffnen braucht einen Moment (der TV schaut einmal auf die Bühne), der Gast-Hinweis macht genau das, was oben steht.
- Beobachtung notieren: TV-Gerät/Browser (z. B. Sony-Browser, Modell), iPhone-Modell, wie lange die Reaktion gefühlt dauert, Foto vom TV mit dem Hinweis.
