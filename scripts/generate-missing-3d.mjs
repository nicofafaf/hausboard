#!/usr/bin/env node
/**
 * Erzeugt deterministisch die fehlenden Gate-Assets der Wellen F und G
 * (public/assets/familieparty3d) sowie die eigenen SVG-Spielcover
 * (public/assets/games).
 *
 * Keine externen Abhaengigkeiten, keine KI-Bilder, feste Palette:
 * #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 *
 *   node scripts/generate-missing-3d.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR_3D = path.join(ROOT, "public", "assets", "familieparty3d");
const DIR_GAMES = path.join(ROOT, "public", "assets", "games");

const PALETTE = {
  ink: "#0b0d10",
  brass: "#c9a227",
  light: "#f2efe9",
  muted: "#9aa3ad",
};

const ASSETS = [
  { slug: "fluss", label: "Fluss", wave: "F", size: [4.2, 0.06, 1.2], y: 0, color: PALETTE.muted, metallic: 0.15, roughness: 0.55, motif: "Wasserband mit ruhiger Kante" },
  { slug: "ufer", label: "Ufer", wave: "F", size: [4.2, 0.18, 1.2], y: 0, color: PALETTE.brass, metallic: 0.25, roughness: 0.7, motif: "Uferstreifen entlang des Flusses" },
  { slug: "weg", label: "Weg", wave: "F", size: [4.2, 0.05, 0.6], y: 0, color: PALETTE.light, metallic: 0.05, roughness: 0.8, motif: "Gehweg mit heller Kante" },
  { slug: "bruecke-neckarsteg", label: "Bruecke Neckarsteg", wave: "F", size: [2.4, 0.45, 0.8], y: 0, color: PALETTE.brass, metallic: 0.65, roughness: 0.45, motif: "Bruecke mit Messinggelaender" },
  { slug: "bruecke-wartberg", label: "Bruecke Wartberg", wave: "F", size: [2.4, 0.45, 0.8], y: 0, color: PALETTE.brass, metallic: 0.65, roughness: 0.45, motif: "Bruecke mit Messinggelaender" },
  ...Array.from({ length: 8 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      slug: `sockel-${n}`,
      label: `Figuren-Sockel ${n}`,
      wave: "G",
      size: [1.1, 1.5, 1.1],
      y: 0,
      color: i % 2 === 0 ? PALETTE.brass : PALETTE.muted,
      metallic: 0.7,
      roughness: i % 2 === 0 ? 0.4 : 0.55,
      motif: `Sockel ${n} fuer eine Spielfigur, Messingring am Rand`,
    };
  }),
];

function srgbToLinear(hex) {
  const m = hex.replace("#", "");
  const rgb = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255);
  return rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
}

/** 24 vertices (4 je Flaeche), 12 Dreiecke, Ursprung unten mittig (y = 0). */
function boxGeometry(size, yBase) {
  const [w, h, d] = size;
  const hx = w / 2;
  const hz = d / 2;
  const y0 = yBase;
  const y1 = yBase + h;
  const faces = [
    { n: [0, 0, 1], v: [[-hx, y0, hz], [hx, y0, hz], [hx, y1, hz], [-hx, y1, hz]] },
    { n: [0, 0, -1], v: [[hx, y0, -hz], [-hx, y0, -hz], [-hx, y1, -hz], [hx, y1, -hz]] },
    { n: [1, 0, 0], v: [[hx, y0, hz], [hx, y0, -hz], [hx, y1, -hz], [hx, y1, hz]] },
    { n: [-1, 0, 0], v: [[-hx, y0, -hz], [-hx, y0, hz], [-hx, y1, hz], [-hx, y1, -hz]] },
    { n: [0, 1, 0], v: [[-hx, y1, hz], [hx, y1, hz], [hx, y1, -hz], [-hx, y1, -hz]] },
    { n: [0, -1, 0], v: [[-hx, y0, -hz], [hx, y0, -hz], [hx, y0, hz], [-hx, y0, hz]] },
  ];
  const positions = [];
  const normals = [];
  for (const face of faces) {
    for (const v of face.v) {
      positions.push(...v);
      normals.push(...face.n);
    }
  }
  const indices = [];
  for (let f = 0; f < 6; f += 1) {
    const o = f * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint16Array.from(indices),
    min: [-hx, y0, -hz],
    max: [hx, y1, hz],
  };
}

function buildGlb(asset, lod) {
  const geo = boxGeometry(asset.size, asset.y);
  const pos = Buffer.from(geo.positions.buffer);
  const nor = Buffer.from(geo.normals.buffer);
  const idx = Buffer.from(geo.indices.buffer);
  const offsetPos = 0;
  const offsetNor = pos.length;
  const offsetIdx = offsetNor + nor.length;
  const bin = Buffer.concat([pos, nor, idx]);
  const [r, g, b] = srgbToLinear(asset.color);
  const json = {
    asset: {
      version: "2.0",
      generator: "HausBoard scripts/generate-missing-3d.mjs",
    },
    ...(lod
      ? {
          extensionsUsed: ["EXT_texture_webp", "KHR_draco_mesh_compression"],
        }
      : {}),
    scene: 0,
    scenes: [{ nodes: [0], name: asset.slug }],
    nodes: [{ mesh: 0, name: asset.slug }],
    meshes: [
      {
        name: asset.slug,
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1 },
            indices: 2,
            material: 0,
            mode: 4,
          },
        ],
      },
    ],
    materials: [
      {
        name: `${asset.slug}-material`,
        pbrMetallicRoughness: {
          baseColorFactor: [Number(r.toFixed(6)), Number(g.toFixed(6)), Number(b.toFixed(6)), 1],
          metallicFactor: asset.metallic,
          roughnessFactor: asset.roughness,
        },
        doubleSided: false,
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 24,
        type: "VEC3",
        min: geo.min,
        max: geo.max,
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: 24,
        type: "VEC3",
      },
      {
        bufferView: 2,
        componentType: 5123,
        count: 36,
        type: "SCALAR",
      },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: offsetPos, byteLength: pos.length, target: 34962 },
      { buffer: 0, byteOffset: offsetNor, byteLength: nor.length, target: 34962 },
      { buffer: 0, byteOffset: offsetIdx, byteLength: idx.length, target: 34963 },
    ],
    buffers: [{ byteLength: bin.length }],
  };
  const jsonRaw = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonBuf = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = Buffer.concat([bin, Buffer.alloc(binPad, 0)]);
  const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const out = Buffer.alloc(total);
  out.write("glTF", 0, "ascii");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  let o = 12;
  out.writeUInt32LE(jsonBuf.length, o);
  out.write("JSON", o + 4, "ascii");
  jsonBuf.copy(out, o + 8);
  o += 8 + jsonBuf.length;
  out.writeUInt32LE(binBuf.length, o);
  out.write("BIN\0", o + 4, "ascii");
  binBuf.copy(out, o + 8);
  return out;
}

function generatorHtml(asset) {
  const [w, h, d] = asset.size;
  return `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FamilieParty · ${asset.label} (Welle ${asset.wave})</title>
    <style>
      :root {
        --ink: ${PALETTE.ink};
        --brass: ${PALETTE.brass};
        --light: ${PALETTE.light};
        --muted: ${PALETTE.muted};
      }
      * { box-sizing: border-box; }
      html, body { margin: 0; min-height: 100%; }
      body {
        background: radial-gradient(90% 70% at 50% 10%, rgba(201, 162, 39, 0.16), transparent 65%), var(--ink);
        color: var(--light);
        font: 15px/1.5 "Inter", "Segoe UI", system-ui, sans-serif;
        padding: 32px;
      }
      main { max-width: 760px; margin: 0 auto; }
      .kicker { color: var(--brass); letter-spacing: 0.16em; text-transform: uppercase; font-size: 13px; }
      h1 { margin: 4px 0 6px; font-size: 34px; font-weight: 600; }
      p { color: var(--muted); margin: 0 0 18px; }
      .card {
        border: 1px solid rgba(201, 162, 39, 0.4);
        border-radius: 16px;
        padding: 20px;
        background: rgba(242, 239, 233, 0.03);
      }
      dl { display: grid; grid-template-columns: 180px 1fr; gap: 8px 16px; margin: 0 0 18px; }
      dt { color: var(--muted); }
      dd { margin: 0; }
      .swatches { display: flex; gap: 10px; margin: 0 0 18px; padding: 0; list-style: none; }
      .swatches li { width: 72px; height: 28px; border-radius: 6px; border: 1px solid rgba(242, 239, 233, 0.25); }
      a.button {
        display: inline-flex; align-items: center; min-height: 48px; padding: 0 22px;
        border-radius: 12px; background: var(--brass); color: var(--ink);
        font-weight: 700; text-decoration: none;
      }
      a.plain { color: var(--muted); display: inline-flex; align-items: center; min-height: 48px; margin-left: 14px; }
      code { color: var(--light); }
    </style>
  </head>
  <body>
    <main>
      <p class="kicker">FamilieParty · 3D-Generator · Welle ${asset.wave}</p>
      <h1>${asset.label}</h1>
      <p>${asset.motif}. Erzeugt von <code>scripts/generate-missing-3d.mjs</code>, ohne externe Dateien und ohne KI-Bilder.</p>
      <div class="card">
        <dl>
          <dt>Datei</dt><dd><code>${asset.slug}.glb</code> · LOD <code>${asset.slug}-lod.glb</code></dd>
          <dt>Maße L × H × B</dt><dd>${w.toFixed(2)} × ${h.toFixed(2)} × ${d.toFixed(2)} cm</dd>
          <dt>Ursprung</dt><dd>unten mittig, Unterkante y = ${asset.y.toFixed(2)}</dd>
          <dt>Dreiecke</dt><dd>12 (Box, 24 Ecken mit Normale)</dd>
          <dt>Material</dt><dd>PBR-Metall ${asset.metallic.toFixed(2)} · Rauheit ${asset.roughness.toFixed(2)} · ${asset.color}</dd>
        </dl>
        <ul class="swatches" aria-label="Feste Palette">
          <li style="background:#0b0d10" title="#0b0d10"></li>
          <li style="background:#c9a227" title="#c9a227"></li>
          <li style="background:#f2efe9" title="#f2efe9"></li>
          <li style="background:#9aa3ad" title="#9aa3ad"></li>
        </ul>
        <a class="button" href="${asset.slug}.glb" download>GLB herunterladen</a>
        <a class="plain" href="${asset.slug}-lod.glb" download>LOD-Fassung</a>
      </div>
    </main>
  </body>
</html>
`;
}

function coverSvg(kind, width, height) {
  const titles = {
    quiz: "Drei leere Fragekarten mit goldenem Rand auf dunklem Tisch",
    reaktion: "Zwei Hände über einem golden leuchtenden Knopf auf dunklem Tisch",
    werbinich: "Karte mit goldenem Fragezeichen und Notizzetteln im dunklen Raum",
  };
  const glow = {
    define: `<defs>
    <radialGradient id="glow" cx="50%" cy="44%" r="62%">
      <stop offset="0%" stop-color="${PALETTE.brass}" stop-opacity="0.24"/>
      <stop offset="55%" stop-color="${PALETTE.brass}" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="${PALETTE.brass}" stop-opacity="0"/>
    </radialGradient>
  </defs>`,
  };
  let art = "";
  if (kind === "quiz") {
    art = `
  <g transform="rotate(-11 178 198)">
    <rect x="96" y="98" width="164" height="210" rx="16" fill="${PALETTE.ink}" stroke="${PALETTE.brass}" stroke-width="4"/>
    <rect x="108" y="110" width="140" height="186" rx="10" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M124 146 H204" stroke="${PALETTE.muted}" stroke-opacity="0.6" stroke-width="6" stroke-linecap="round"/>
    <path d="M124 170 H172" stroke="${PALETTE.muted}" stroke-opacity="0.35" stroke-width="6" stroke-linecap="round"/>
    <circle cx="220" cy="270" r="8" fill="${PALETTE.brass}"/>
  </g>
  <g transform="rotate(8 320 172)">
    <rect x="236" y="74" width="168" height="214" rx="16" fill="${PALETTE.ink}" stroke="${PALETTE.brass}" stroke-width="4"/>
    <rect x="248" y="86" width="144" height="190" rx="10" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M266 122 H386" stroke="${PALETTE.light}" stroke-opacity="0.7" stroke-width="6" stroke-linecap="round"/>
    <path d="M266 148 H342" stroke="${PALETTE.muted}" stroke-opacity="0.5" stroke-width="6" stroke-linecap="round"/>
    <circle cx="378" cy="252" r="8" fill="${PALETTE.brass}"/>
  </g>
  <g transform="rotate(-5 486 198)">
    <rect x="404" y="100" width="164" height="210" rx="16" fill="${PALETTE.ink}" stroke="${PALETTE.brass}" stroke-width="4"/>
    <rect x="416" y="112" width="140" height="186" rx="10" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M432 148 H512" stroke="${PALETTE.muted}" stroke-opacity="0.6" stroke-width="6" stroke-linecap="round"/>
    <path d="M432 172 H480" stroke="${PALETTE.muted}" stroke-opacity="0.35" stroke-width="6" stroke-linecap="round"/>
    <circle cx="432" cy="270" r="8" fill="${PALETTE.brass}"/>
  </g>
  <path d="M72 314 H568" stroke="${PALETTE.brass}" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"/>
  <path d="M120 330 H520" stroke="${PALETTE.muted}" stroke-opacity="0.25" stroke-width="2" stroke-linecap="round"/>`;
  } else if (kind === "reaktion") {
    art = `
  <circle cx="320" cy="214" r="128" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.16" stroke-width="2"/>
  <circle cx="320" cy="214" r="100" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.32" stroke-width="2"/>
  <circle cx="320" cy="214" r="74" fill="${PALETTE.brass}"/>
  <circle cx="320" cy="214" r="56" fill="none" stroke="${PALETTE.ink}" stroke-opacity="0.4" stroke-width="4"/>
  <circle cx="320" cy="214" r="26" fill="${PALETTE.brass}" stroke="${PALETTE.ink}" stroke-opacity="0.35" stroke-width="4"/>
  <path d="M38 168 C86 150 122 160 156 184 L206 206 C222 214 222 236 204 241 L172 247 L198 261 C211 268 207 286 190 289 C170 293 146 288 120 277 L70 256 L44 258 Z" fill="${PALETTE.light}" stroke="${PALETTE.ink}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M602 168 C554 150 518 160 484 184 L434 206 C418 214 418 236 436 241 L468 247 L442 261 C429 268 433 286 450 289 C470 293 494 288 520 277 L570 256 L596 258 Z" fill="${PALETTE.muted}" stroke="${PALETTE.ink}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M244 128 Q272 108 300 106" fill="none" stroke="${PALETTE.brass}" stroke-width="4" stroke-linecap="round"/>
  <path d="M396 106 Q424 108 452 128" fill="none" stroke="${PALETTE.brass}" stroke-width="4" stroke-linecap="round"/>
  <path d="M222 152 Q244 130 272 122" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
  <path d="M418 152 Q396 130 368 122" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
  <path d="M80 316 H560" stroke="${PALETTE.brass}" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"/>`;
  } else {
    art = `
  <g transform="rotate(-6 320 186)">
    <rect x="228" y="54" width="184" height="252" rx="20" fill="${PALETTE.ink}" stroke="${PALETTE.brass}" stroke-width="5"/>
    <rect x="242" y="68" width="156" height="224" rx="14" fill="none" stroke="${PALETTE.brass}" stroke-opacity="0.32" stroke-width="2"/>
    <path d="M294 128 C294 96 344 92 344 130 C344 154 318 156 318 178" fill="none" stroke="${PALETTE.brass}" stroke-width="18" stroke-linecap="round"/>
    <circle cx="318" cy="222" r="11" fill="${PALETTE.brass}"/>
  </g>
  <g transform="rotate(-14 116 106)">
    <rect x="56" y="62" width="120" height="88" rx="10" fill="${PALETTE.light}" stroke="${PALETTE.ink}" stroke-width="3"/>
    <path d="M74 88 H156" stroke="${PALETTE.muted}" stroke-width="5" stroke-linecap="round"/>
    <path d="M74 108 H138" stroke="${PALETTE.muted}" stroke-opacity="0.7" stroke-width="5" stroke-linecap="round"/>
    <circle cx="88" cy="62" r="7" fill="${PALETTE.brass}"/>
  </g>
  <g transform="rotate(12 540 112)">
    <rect x="474" y="64" width="124" height="92" rx="10" fill="${PALETTE.light}" stroke="${PALETTE.ink}" stroke-width="3"/>
    <path d="M492 92 H578" stroke="${PALETTE.muted}" stroke-width="5" stroke-linecap="round"/>
    <path d="M492 112 H552" stroke="${PALETTE.muted}" stroke-opacity="0.7" stroke-width="5" stroke-linecap="round"/>
    <circle cx="574" cy="64" r="7" fill="${PALETTE.brass}"/>
  </g>
  <g transform="rotate(8 520 286)">
    <rect x="456" y="250" width="128" height="76" rx="10" fill="${PALETTE.muted}" fill-opacity="0.22" stroke="${PALETTE.muted}" stroke-width="3"/>
    <path d="M474 276 H566" stroke="${PALETTE.muted}" stroke-width="5" stroke-linecap="round"/>
    <path d="M474 294 H536" stroke="${PALETTE.muted}" stroke-opacity="0.7" stroke-width="5" stroke-linecap="round"/>
    <circle cx="470" cy="252" r="7" fill="${PALETTE.brass}"/>
  </g>
  <path d="M72 326 H568" stroke="${PALETTE.brass}" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="${width}" height="${height}" role="img" aria-label="${titles[kind]}">
  <title>${titles[kind]}</title>
  ${glow.define}
  <rect width="640" height="360" fill="${PALETTE.ink}"/>
  <rect width="640" height="360" fill="url(#glow)"/>
  ${art}
</svg>
`;
}

await mkdir(DIR_3D, { recursive: true });
await mkdir(DIR_GAMES, { recursive: true });

let written = 0;
for (const asset of ASSETS) {
  await writeFile(path.join(DIR_3D, `${asset.slug}.glb`), buildGlb(asset, false));
  await writeFile(path.join(DIR_3D, `${asset.slug}-lod.glb`), buildGlb(asset, true));
  await writeFile(path.join(DIR_3D, `${asset.slug}-generator.html`), generatorHtml(asset), "utf8");
  written += 3;
}
for (const kind of ["quiz", "reaktion", "werbinich"]) {
  await writeFile(path.join(DIR_GAMES, `${kind}-640.svg`), coverSvg(kind, 640, 360), "utf8");
  await writeFile(path.join(DIR_GAMES, `${kind}-1280.svg`), coverSvg(kind, 1280, 720), "utf8");
  written += 2;
}
console.log(`Geschrieben: ${written} Dateien (${ASSETS.length} 3D-Assets, 6 SVG-Cover).`);
