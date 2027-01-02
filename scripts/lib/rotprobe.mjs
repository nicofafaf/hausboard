/**
 * W31 P2: Urteil fuer den getrennten, lastarmen Rotprobe-Lauf.
 * Erwartet: nur Welle w8, kein 12-Burner-Verwerfen, Bildcache rot mit
 * Trefferfehlern, Bildcache-Selbstprobe ok und w8-p1 rot.
 */
export function pruefeRotprobe(bericht, status) {
  const gruende = [];
  if (!bericht) return { ok: false, gruende: ["kein Bericht"] };
  if (status !== 1) gruende.push(`Exit ${status} statt 1`);
  const verwerfen = bericht.verwerfen ?? {};
  if (verwerfen.aktiv) gruende.push("Verwerfen aktiv (nicht lastarm)");
  if (verwerfen.verworfen) gruende.push("Lauf verworfen");
  const bildcache = bericht.bildcache ?? {};
  const trefferfehler = Number(bildcache.trefferfehler) || 0;
  if (!(trefferfehler > 0)) gruende.push("keine Bildcache-Trefferfehler");
  if (bildcache.rot !== true) gruende.push("Bildcache nicht rot");
  if (bildcache.selbstprobe?.ok !== true) gruende.push("Bildcache-Selbstprobe nicht ok");
  const ergebnisse = Array.isArray(bericht.ergebnisse) ? bericht.ergebnisse : [];
  const w8p1 = ergebnisse.find((e) => e?.name === "w8-p1");
  if (!w8p1) gruende.push("w8-p1 fehlt");
  const andere = ergebnisse.filter((e) => e?.wave && e.wave !== "w8");
  if (andere.length > 0) gruende.push(`andere Wellen gelaufen: ${andere.map((e) => e.name).join(", ")}`);
  return {
    ok: gruende.length === 0,
    gruende,
    status,
    trefferfehler,
    bildcacheRot: bildcache.rot === true,
    selbstprobeOk: bildcache.selbstprobe?.ok === true,
    verwerfenAktiv: Boolean(verwerfen.aktiv),
    verwerfen: Boolean(verwerfen.verworfen),
    w8p1Ok: w8p1?.ok ?? null,
    wellen: [...new Set(ergebnisse.map((e) => e.wave).filter(Boolean))],
  };
}
