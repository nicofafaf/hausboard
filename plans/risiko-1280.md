# Klassik-Risikophase bei 1280×720

## Ursache

- `.act-brett__spielmitte` ist auf `top: 70%; bottom: 0` gesetzt. Bei 1280×720 bleiben der Risikobox damit nur 191 px Höhe (Bühnenmitte y 518 bis 709).
- `.act-brett__risikoleiste` brach wegen ihrer Breite in zwei Reihen um (97 px + 12 px + 97 px = 206 px). Die Box wurde 302 px hoch und lief unten um 56 px aus der Bühnenmitte heraus; `overflow: hidden` schnitt die dritte Stufe ab.
- Bei 1920×1080 passten alle drei Stufen bereits in eine Reihe (Box 289 px in 298 px Bühnenmitte).

## Fix

In `components/activity/brett/activity-brett.css` nur im Block `@media (max-height: 820px)` und nur für `.act-brett__wurfbox--risiko`:

- Risikobox nutzt `max-width: 100%` und `padding: 4px 16px`.
- Risikoleiste: `gap: 8px`, `margin-top: 8px`.
- Risikostufe: `padding: 8px 12px`.

Keine Schrift unter 28 px, keine Transform-Skalierung, keine neuen Farben. Die Stufen bleiben 97 px hoch.

## Messung nach dem Fix

- 1280×720: Box 863×185 px, y 521 bis 706 in Bühnenmitte 518 bis 709; drei Stufen je 97 px hoch (Breiten 273, 271, 269 px), `overflowBottom: 0`, `overflowRight: 0`, kein Scrollen.
- 1920×1080: Box 907×289 px, y 772 bis 1062 in Bühnenmitte 768 bis 1066; drei Stufen je 97 px hoch, `overflowBottom: 0`, kein Scrollen.
- Handy-Klickziele der Risikostufen: je 147×72 px (mindestens 56 px).

## Prüfung

`scripts/activity-figuren-check.mjs` misst wieder beides in der Risikophase und prüft alle drei Stufen auf vollständige Sichtbarkeit, Überlauf und Mindestgröße. Screenshot 11 zeigt wieder die Risikophase bei 1280×720, Screenshot 10 die bei 1920×1080.
