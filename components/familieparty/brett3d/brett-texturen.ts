"use client";

import * as THREE from "three";

/**
 * FamilieParty – Texturen für das 3D-Brett.
 *
 * Alle drei Bilder entstehen hier im Browser aus Rechtecken und Rauschen: kein
 * fremdes Bild, keine Lizenzfrage, keine Datei im öffentlichen Ordner. Sie
 * sind damit so frei wie CC0 – selbst gemacht, null Bedingungen.
 */

function zufall(start: number): () => number {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function leinwand(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");
  return { canvas, ctx };
}

function textur(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

const stein = new Map<string, THREE.CanvasTexture>();
const holz = new Map<string, THREE.CanvasTexture>();
const messing = new Map<string, THREE.CanvasTexture>();

/** Sandsteinquader mit Mörtel: für Brücke, Schleuse und Sockel. */
export function steinTextur(): THREE.CanvasTexture {
  const fertig = stein.get("sandstein");
  if (fertig) return fertig;
  const { canvas, ctx } = leinwand();
  const z = zufall(7);
  ctx.fillStyle = "#6a6055";
  ctx.fillRect(0, 0, 128, 128);
  const reihe = 21;
  for (let y = 0; y < 128; y += reihe) {
    const versatz = ((y / reihe) % 2) * 18;
    for (let x = -18; x < 128; x += 36) {
      const hell = 0.82 + z() * 0.3;
      const r = Math.round(106 * hell);
      const g = Math.round(96 * hell);
      const b = Math.round(84 * hell);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x + versatz + 1.5, y + 1.5, 33, reihe - 3);
    }
  }
  const map = textur(canvas);
  stein.set("sandstein", map);
  return map;
}

/** Eichenbohlen mit Maserung: für Brückendeck und Wegweiser. */
export function holzTextur(): THREE.CanvasTexture {
  const fertig = holz.get("eiche");
  if (fertig) return fertig;
  const { canvas, ctx } = leinwand();
  const z = zufall(19);
  ctx.fillStyle = "#6a5334";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const hell = 0.8 + z() * 0.35;
    ctx.fillStyle = `rgb(${Math.round(106 * hell)}, ${Math.round(83 * hell)}, ${Math.round(52 * hell)})`;
    ctx.fillRect(0, y + 1, 128, 14);
    ctx.strokeStyle = "rgba(40, 28, 16, 0.5)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const versatz = z() * 14;
      ctx.beginPath();
      ctx.moveTo(0, y + 2 + versatz);
      ctx.bezierCurveTo(40, y + versatz, 84, y + 2 + versatz, 128, y + versatz);
      ctx.stroke();
    }
  }
  const map = textur(canvas);
  holz.set("eiche", map);
  return map;
}

/** Messing mit weichem Glanz: für Tor, Ringe und Wegkanten. */
export function messingTextur(): THREE.CanvasTexture {
  const fertig = messing.get("messing");
  if (fertig) return fertig;
  const { canvas, ctx } = leinwand();
  const z = zufall(31);
  const glanz = ctx.createLinearGradient(0, 0, 0, 128);
  glanz.addColorStop(0, "#d8b64a");
  glanz.addColorStop(0.45, "#b8912f");
  glanz.addColorStop(0.7, "#c9a227");
  glanz.addColorStop(1, "#8a6a1c");
  ctx.fillStyle = glanz;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i += 1) {
    const x = z() * 128;
    const y = z() * 128;
    ctx.fillStyle = `rgba(255, 244, 210, ${0.02 + z() * 0.05})`;
    ctx.fillRect(x, y, 1 + z() * 3, 1);
  }
  const map = textur(canvas);
  messing.set("messing", map);
  return map;
}
