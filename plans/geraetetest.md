# Gerätetest: Sony-TV und iPhone (Nico, 4 Handgriffe, ~3 Minuten)

Alles, was ein Browser ohne Zutun nachstellen kann, prüft `geraeteweg-check` (lokal in `check:tv`, live mit `LIVE_BASE=https://hausnsu.de`): auch einen TV-Browser mit Bewohner-Cookie und das Sperren mitten in der Kartenwahl. Am echten Gerät bleiben vier Handgriffe. Was nur die Hardware zeigt: wie es sich aus 3 m anfühlt, ob das iPhone wirklich koppelt und ob das Sony-Bild mitzieht.

Vorbereitung: Sony-TV auf **https://hausnsu.de/tv** öffnen (Browser des TV oder HDMI-Bild). iPhone auf **https://hausnsu.de** (Safari, als Nico angemeldet). Beide im selben WLAN.

## 1. Koppeln

- **Link TV:** https://hausnsu.de/tv/koppeln
- **Link iPhone:** https://hausnsu.de/verbinden?code=<Code am TV> (oder QR-Code mit der iPhone-Kamera scannen)
- **So:** Code am TV ablesen, am iPhone eintippen, „Verbinden“ drücken.
- **Soll-Bild TV:** ![Koppeln am TV](screenshots/geraeteweg/koppeln-tv-1280x720.png) – 4-stelliger Code und QR-Code, aus 3 m lesbar, kein Scrollen.
- **Soll danach:** Das iPhone landet auf `/fernbedienung/steuern` (Karten „Heute / Alltag / Küche / Spiele / Haus“), der TV wechselt von selbst auf `/tv`.
- **Fehler wäre:** Code nicht lesbar, iPhone bleibt auf `/verbinden` stehen, TV wechselt nicht binnen ~1 s.

## 2. Fernbedienung

- **Link iPhone:** https://hausnsu.de/fernbedienung/steuern
- **So:** Oben „Heute“ und „Spiele“ antippen, dazwischen „Zurück“.
- **Soll-Bild iPhone:** ![Fernbedienung am Handy](screenshots/geraeteweg/fernbedienung-handy-390x844.png) – oben die Karten, darunter das TV-Bild, unten „Gäste sind gesperrt“ mit „Gast freigeben“.
- **Soll danach:** Das TV-Bild wechselt sofort mit, am TV erscheint kurz „Nico steuert“. Kein Hängen, kein Doppelsprung.
- **Fehler wäre:** Reaktion über ~1 s, TV-Bild und Handy zeigen Unterschiedliches, „Nico steuert“ fehlt.

## 3. Kartenwahl

- **Link iPhone:** https://hausnsu.de/fernbedienung/steuern (Karte „Spiele“)
- **So:** Am iPhone „Spiele“ antippen.
- **Soll-Bild TV:** ![Spiele am TV](screenshots/geraeteweg/karte-spiele-tv-1280x720.png) – der TV zeigt `/tv/spiele` mit „FamilieParty, Activity, Kistenstapel, Rückblick und Kopfgeld“.
- **Soll danach:** Wechsel deutlich unter einer Sekunde, die Karte „Spiele“ ist oben hervorgehoben.
- **Fehler wäre:** TV bleibt auf „Heute“, Seite lädt neu oder zeigt „Bild wird geladen“.

## 4. Gäste-Sperre

- **Link Gast-Handy (privates Fenster, ohne Anmeldung):** https://hausnsu.de/verbinden?code=<Code am TV> → Namen „Gast“ eingeben.
- **Link TV:** https://hausnsu.de/tv/koppeln
- **So:** (a) Am TV (oder in Nicos Fernbedienung unten) **„Gast freigeben“** drücken → das Gast-Handy tritt bei und darf eine Karte wählen. (b) In Nicos Fernbedienung **„Gäste sperren“** drücken → das Gast-Handy liest wieder die Sperre.
- **Soll-Bild TV frei:** ![Gast frei am TV](screenshots/geraeteweg/gast-frei-tv-koppeln-1280x720.png) – „Gäste dürfen steuern“ mit Knopf „Gäste sperren“.
- **Soll-Bild TV gesperrt:** ![Gast gesperrt am TV](screenshots/geraeteweg/gast-gesperrt-tv-koppeln-1280x720.png) – „Gäste sind gesperrt“ mit Knopf „Gast freigeben“.
- **Soll am Gast-Handy:** gesperrt → „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“ mit Knopf „Zur Startseite“, keine Karten, keine Steuerknöpfe; das passiert von selbst, ohne dass der Gast noch etwas drückt (auch mitten in der Kartenwahl). Frei → Fernbedienung ohne Gastschalter.
- **Soll-Bild Gast-Handy gesperrt:** ![Gast gesperrt am Handy](screenshots/geraeteweg/gast-raus-tv-kartenwahl-390x844.png)
- **Fehler wäre:** Gast steuert trotz Sperre, der Gast bleibt auf der Fernbedienung stehen und braucht erst einen Klick, der TV zieht nicht binnen ~3 s nach, oder ein Bewohner-Handy wird gesperrt.

## Schluss

Am TV **https://hausnsu.de/tv** öffnen (ruhig auf „Heute“, kein Hinweis), Handy-Fernbedienung zumachen, Gast-Fenster schließen. Das Gast-Handy bleibt gesperrt.

Notieren, falls etwas abweicht: TV-Modell/Browser, iPhone-Modell, gefühlte Reaktionszeit, Foto vom TV.
