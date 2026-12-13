# Runde BW – Absturz eingegrenzt, Scrollen behoben

## Absturz
- `--disable-gpu --disable-software-rasterizer --use-gl=swiftshader
  --js-flags=--max-old-space-size=2048`: Absturz bleibt.
- `--disable-webgl` (erzwingt die 2D-Silhouette des Bretts): Absturz bleibt.
- `--mute-audio --disable-audio-output`: Absturz bleibt.
- TV allein, 14 s, ohne Klick: **kein Absturz**.
- Der Absturz kommt direkt nach dem ersten 1920×1080-Screenshot, danach sind
  beide Handy-Seiten weg. Verdacht: Speicherspitze beim Screenshot mit drei
  Seiten in einem Browser. Nächster Schritt: TV in einem eigenen Browser und
  Screenshot über CDP mit `captureBeyondViewport: false`.

## Scrollen
- `html:has(.fp-tv), body:has(.fp-tv) {height:100dvh; margin:0; overflow:hidden}`
  und `.fp-tv {height:100dvh; max-height:100dvh}`.
- Gemessen: 1920×1080 → `scrollHeight 1080 = innerHeight 1080`.
  1280×720 → `scrollHeight 720 = innerHeight 720`. Kein Scrollen mehr.
- `body.scrollHeight` ist weiter 1527. Ob dabei Inhalt abgeschnitten wird, ist
  **nicht geprüft**.

## Kette
- Nicht durchgespielt. Keine Screenshots der Stufen, keine Soll/Ist-Tabelle.
