import * as THREE from "three";
import { RANK_SHORT, SUIT_GLYPH, SUIT_LABEL, isRed } from "@/lib/cards/deck";
import type { Card } from "@/lib/cards/deck";

/** Vorderseite als Bild: weiße Karte mit Farbe, Bild und deutschem Namen. */
export function frontTexture(card: Card): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 358;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const red = isRed(card);
    ctx.fillStyle = "#f5f1e6";
    ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = "#d8d2c2";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 352);

    ctx.fillStyle = red ? "#a8272b" : "#191c20";
    ctx.textAlign = "left";
    ctx.font = "bold 54px Inter, sans-serif";
    ctx.fillText(RANK_SHORT[card.rank], 18, 62);
    ctx.font = "44px serif";
    ctx.fillText(SUIT_GLYPH[card.suit], 20, 108);

    ctx.textAlign = "center";
    ctx.font = "120px serif";
    ctx.fillText(SUIT_GLYPH[card.suit], 128, 240);

    ctx.fillStyle = red ? "#7d2023" : "#3a4048";
    ctx.font = "600 26px Inter, sans-serif";
    ctx.fillText(SUIT_LABEL[card.suit], 128, 316);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Rückseite: dunkles Muster mit Messing-Raute. */
export function backTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 358;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2b3541";
    ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = "#a88b45";
    ctx.lineWidth = 3;
    for (let x = -358; x < 256; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 358, 358);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 358, 0);
      ctx.lineTo(x, 358);
      ctx.stroke();
    }
    ctx.strokeStyle = "#d8b45c";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 338);
    ctx.beginPath();
    ctx.arc(128, 179, 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const CARD_W = 0.36;
export const CARD_H = 0.5;
