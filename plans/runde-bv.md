# Runde BV – volle Kette im Browser

## Stand
- Treiber `tmp/bv-kette.mjs` startet über die Dev-Route eine echte Partie mit
  zwei Testpersonen, öffnet TV (1920×1080) und zwei Handys und spielt über die
  sichtbaren Knöpfe.
- Belegt ist nur **Stufe 1, Rundenstart** (`screenshots/runde-bv/01-runde-1.png`):
  Dauer 2000 ms (`window.__bu`), kleinster sichtbarer Text 28 px, 0
  abgeschnittene Texte.
- Danach stürzt der Chromium-Prozess beim ersten Minispiel ab
  („Target page, context or browser has been closed"). Zwei Läufe, gleicher
  Punkt. Ursache nicht gefunden; Verdacht: die 3D-Brettfläche bei 1920×1080 im
  Software-Renderer.

## Offen
- Brettzug, Ansage, Countdown, Minispiel, Ergebnis, Rundenwechsel und Finale
  wurden **nicht** durchgespielt und nicht gemessen.
- Die Seite scrollt (`scroll: true`). Das ist ein offener Punkt: die TV-Seite
  ist höher als 1080 px.
- Der 11,5-px-Text aus BU ist im Rundenstart nicht sichtbar; die kleinste
  sichtbare Schrift ist 28 px.

## Nächster Schritt
- 3D-Brett im Test abschalten oder den Speicher des Browsers erhöhen, dann den
  Treiber erneut laufen lassen.
