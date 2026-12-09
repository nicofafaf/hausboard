/**
 * WebGL-Raumszenen für die Detailansicht. Bewusst mit einfachen Körpern
 * gebaut (keine Modell-Assets): warme Beleuchtung, ruhige Kamera, sieben
 * Archetypen für die 16 Bereiche. Wird nur im Browser dynamisch geladen.
 */
import * as THREE from "three";
import type { Archetype } from "@/lib/haushalt/house";

const PALETTE = {
  oak: 0xc19660,
  oakDark: 0x8a6a45,
  linen: 0xd8d1c4,
  white: 0xe8e3da,
  stone: 0x3b4149,
  stoneLight: 0x565d67,
  dark: 0x232830,
  green: 0x6f8f74,
  greenDeep: 0x4c6b53,
  brass: 0xc9a227,
  glass: 0x8fa3ad,
  floor: 0x171b21,
  wall: 0x3b4552,
} as const;

type MaterialOptions = { rough?: number; metal?: number; emissive?: number };

function material(color: number, options: MaterialOptions = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.rough ?? 0.74,
    metalness: options.metal ?? 0.05,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissive ? 1.1 : 0,
  });
}

function box(
  width: number,
  height: number,
  depth: number,
  color: number,
  x: number,
  y: number,
  z: number,
  options: MaterialOptions = {},
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material(color, options),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  color: number,
  x: number,
  y: number,
  z: number,
  segments = 24,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material(color, { rough: 0.55 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphere(radius: number, color: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    material(color, { rough: 0.6 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function plant(x: number, z: number, scale = 1) {
  const group = new THREE.Group();
  group.add(cylinder(0.18 * scale, 0.14 * scale, 0.3 * scale, PALETTE.stoneLight, x, 0.15 * scale, z));
  group.add(sphere(0.3 * scale, PALETTE.green, x, 0.55 * scale, z));
  group.add(sphere(0.22 * scale, PALETTE.greenDeep, x + 0.14 * scale, 0.72 * scale, z - 0.06 * scale));
  return group;
}

function rug(width: number, depth: number, color: number, x: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    material(color, { rough: 0.95 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.012, z);
  return mesh;
}

function kitchen() {
  const group = new THREE.Group();
  group.add(box(5.4, 0.86, 0.66, PALETTE.oak, 0, 0.43, -3.1));
  group.add(box(5.5, 0.07, 0.72, PALETTE.stoneLight, 0, 0.9, -3.1, { rough: 0.4 }));
  group.add(box(5.4, 0.5, 0.05, 0xc3ccd6, 0, 1.2, -3.42));
  group.add(box(3.2, 0.62, 0.34, PALETTE.oakDark, -1.1, 2.05, -3.35));
  group.add(box(0.9, 0.34, 0.5, PALETTE.stoneLight, 1.3, 2.28, -3.2, { metal: 0.4 }));

  group.add(box(2.7, 0.86, 1.15, PALETTE.dark, 0.2, 0.43, 0.3));
  group.add(box(2.8, 0.07, 1.24, PALETTE.stoneLight, 0.2, 0.9, 0.3, { rough: 0.4 }));

  group.add(box(0.68, 0.04, 0.44, PALETTE.stone, -1.2, 0.94, -3.1));
  group.add(cylinder(0.03, 0.03, 0.34, PALETTE.brass, -1.2, 1.12, -3.32));

  for (const x of [-0.5, 0.9]) {
    group.add(cylinder(0.2, 0.2, 0.05, PALETTE.oakDark, x, 0.66, 1.15));
    group.add(cylinder(0.04, 0.04, 0.64, PALETTE.dark, x, 0.33, 1.15));
  }

  group.add(box(0.9, 0.03, 0.35, PALETTE.stone, 1.4, 0.95, 0.3));
  group.add(plant(-2.35, -2.6, 0.85));
  return group;
}

function living() {
  const group = new THREE.Group();
  group.add(rug(3.8, 2.8, 0x2b3037, 0, 0.4));

  group.add(box(3.3, 0.4, 1.15, PALETTE.linen, 0, 0.34, -1.3));
  group.add(box(3.3, 0.62, 0.22, PALETTE.linen, 0, 0.72, -1.82, { rough: 0.9 }));
  for (const x of [-1.62, 1.62]) {
    group.add(box(0.22, 0.52, 1.15, PALETTE.linen, x, 0.5, -1.3, { rough: 0.9 }));
  }
  for (const x of [-0.78, 0.18, 0.9]) {
    group.add(box(0.8, 0.16, 0.9, PALETTE.white, x, 0.6, -1.28, { rough: 1 }));
  }

  group.add(box(1.9, 0.07, 0.92, PALETTE.oak, 0, 0.42, 0.55, { rough: 0.5 }));
  for (const x of [-0.8, 0.8]) {
    for (const z of [0.16, 0.94]) {
      group.add(box(0.06, 0.4, 0.06, PALETTE.dark, x, 0.2, z));
    }
  }
  group.add(box(0.34, 0.06, 0.26, PALETTE.brass, 0.1, 0.49, 0.5, { metal: 0.6, rough: 0.3 }));

  group.add(box(2.4, 1.9, 0.34, PALETTE.oakDark, -3.1, 0.95, -3.5));
  for (const y of [0.5, 1.05, 1.6]) {
    group.add(box(2.2, 0.05, 0.3, PALETTE.oak, -3.1, y, -3.3));
  }
  group.add(box(0.16, 0.26, 0.18, PALETTE.linen, -3.5, 1.72, -3.3));
  group.add(box(0.12, 0.3, 0.16, PALETTE.brass, -3.0, 1.74, -3.3));

  group.add(cylinder(0.14, 0.14, 0.02, PALETTE.dark, 2.6, 0.02, -2.4));
  group.add(cylinder(0.03, 0.03, 1.7, PALETTE.dark, 2.6, 0.85, -2.4));
  group.add(sphere(0.17, PALETTE.white, 2.6, 1.75, -2.4));
  group.add(plant(2.9, 0.6, 1));
  return group;
}

function bedroom() {
  const group = new THREE.Group();
  group.add(rug(3.4, 2.6, 0x2c313a, 0, 0.9));

  group.add(box(2.0, 0.36, 2.3, PALETTE.oakDark, 0, 0.22, 0.1));
  group.add(box(1.9, 0.26, 2.2, PALETTE.white, 0, 0.53, 0.1, { rough: 0.95 }));
  group.add(box(1.9, 0.12, 1.5, PALETTE.linen, 0, 0.66, 0.42, { rough: 1 }));
  group.add(box(2.1, 0.95, 0.12, PALETTE.oak, 0, 0.62, -1.1, { rough: 0.6 }));
  for (const x of [-0.45, 0.45]) {
    group.add(box(0.72, 0.16, 0.42, PALETTE.white, x, 0.74, -0.72, { rough: 1 }));
  }

  for (const x of [-1.4, 1.4]) {
    group.add(box(0.5, 0.46, 0.44, PALETTE.oak, x, 0.23, -0.95));
    group.add(cylinder(0.03, 0.03, 0.3, PALETTE.dark, x, 0.6, -0.95));
    group.add(sphere(0.11, 0xffe6bd, x, 0.8, -0.95));
  }

  group.add(box(2.4, 2.1, 0.62, PALETTE.oakDark, 2.75, 1.05, -3.25));
  group.add(box(0.03, 1.9, 0.02, PALETTE.dark, 2.75, 1.05, -2.93));
  group.add(box(0.12, 0.03, 0.04, PALETTE.brass, 2.68, 1.1, -2.92));
  group.add(box(0.12, 0.03, 0.04, PALETTE.brass, 2.82, 1.1, -2.92));
  group.add(plant(-2.9, -2.6, 0.9));
  return group;
}

function bathroom() {
  const group = new THREE.Group();
  group.add(box(7.0, 1.25, 0.05, PALETTE.stoneLight, 0, 1.3, -3.72));
  group.add(box(0.05, 1.25, 7.0, PALETTE.stoneLight, -3.72, 1.3, 0));

  group.add(box(1.95, 0.55, 0.95, PALETTE.white, -1.5, 0.3, -2.6, { rough: 0.35 }));
  group.add(box(1.6, 0.12, 0.6, PALETTE.glass, -1.5, 0.58, -2.6, { rough: 0.15, metal: 0.2 }));
  group.add(cylinder(0.03, 0.03, 0.42, PALETTE.brass, -1.5, 0.72, -3.0));

  group.add(box(1.8, 0.85, 0.6, PALETTE.oak, 1.5, 0.44, -3.4));
  group.add(box(1.6, 0.1, 0.48, PALETTE.white, 1.5, 0.9, -3.4, { rough: 0.3 }));
  group.add(box(0.03, 0.03, 0.2, PALETTE.brass, 1.5, 1.0, -3.15));
  group.add(box(1.3, 0.85, 0.03, PALETTE.glass, 1.5, 1.9, -3.7, { rough: 0.1, metal: 0.6 }));

  group.add(box(0.46, 0.4, 0.62, PALETTE.white, 3.1, 0.3, -1.1, { rough: 0.4 }));
  group.add(box(0.5, 0.55, 0.18, PALETTE.white, 3.1, 0.62, -1.42, { rough: 0.4 }));

  group.add(box(0.52, 0.72, 0.04, PALETTE.linen, -2.6, 1.5, -3.7, { rough: 1 }));
  group.add(plant(3.7, -3.6, 0.6));
  return group;
}

function hallway() {
  const group = new THREE.Group();
  group.add(rug(1.6, 4.4, 0x2b3037, -0.2, 0.6));

  group.add(box(1.9, 0.14, 0.46, PALETTE.oak, -1.8, 0.44, -2.2, { rough: 0.55 }));
  for (const x of [-2.6, -1.0]) {
    for (const z of [-2.38, -2.02]) {
      group.add(box(0.07, 0.42, 0.07, PALETTE.dark, x, 0.21, z));
    }
  }
  group.add(box(0.34, 0.1, 0.34, PALETTE.white, -1.9, 0.56, -2.2, { rough: 1 }));

  group.add(box(0.06, 2.1, 0.06, PALETTE.dark, 1.9, 1.05, -3.55));
  group.add(box(1.0, 0.06, 0.06, PALETTE.dark, 1.65, 2.05, -3.55));
  for (const x of [1.25, 1.6, 1.95]) {
    group.add(cylinder(0.02, 0.02, 0.12, PALETTE.brass, x, 1.95, -3.55));
  }
  group.add(box(0.36, 0.9, 0.16, PALETTE.linen, 1.25, 1.45, -3.55, { rough: 1 }));
  group.add(box(0.4, 1.0, 0.18, PALETTE.dark, 1.62, 1.4, -3.55, { rough: 1 }));

  group.add(box(1.6, 0.5, 0.4, PALETTE.oakDark, 2.9, 0.35, -2.2));
  group.add(box(1.5, 0.04, 0.38, PALETTE.oak, 2.9, 0.6, -2.2));
  group.add(box(0.3, 0.12, 0.26, PALETTE.dark, 2.6, 0.13, -2.2));

  group.add(box(1.05, 2.15, 0.1, PALETTE.oakDark, 3.5, 1.08, -3.67));
  group.add(sphere(0.05, PALETTE.brass, 3.15, 1.02, -3.6));

  group.add(box(1.2, 0.06, 0.36, PALETTE.oak, -3.2, 0.92, -2.9));
  group.add(box(0.06, 0.9, 0.06, PALETTE.dark, -3.7, 0.46, -2.9));
  group.add(box(0.06, 0.9, 0.06, PALETTE.dark, -2.7, 0.46, -2.9));
  group.add(box(0.26, 0.08, 0.2, PALETTE.brass, -3.1, 1.0, -2.9, { metal: 0.5, rough: 0.3 }));
  return group;
}

function utility() {
  const group = new THREE.Group();
  group.add(box(0.78, 0.86, 0.72, PALETTE.white, -1.5, 0.43, -3.55, { rough: 0.4 }));
  group.add(box(0.78, 0.86, 0.72, PALETTE.white, -0.6, 0.43, -3.55, { rough: 0.4 }));
  for (const x of [-1.5, -0.6]) {
    const door = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.04, 26),
      material(PALETTE.stone, { rough: 0.2, metal: 0.3 }),
    );
    door.rotation.x = Math.PI / 2;
    door.position.set(x, 0.46, -3.18);
    group.add(door);
    group.add(box(0.5, 0.05, 0.3, PALETTE.stoneLight, x, 0.9, -3.55));
  }

  group.add(box(2.6, 0.05, 0.42, PALETTE.oak, 1.6, 1.9, -3.55));
  group.add(box(2.6, 0.05, 0.42, PALETTE.oak, 1.6, 1.3, -3.55));
  group.add(box(2.6, 0.05, 0.42, PALETTE.oak, 1.6, 0.7, -3.55));
  group.add(box(0.06, 1.9, 0.06, PALETTE.dark, 0.36, 0.95, -3.72));
  group.add(box(0.06, 1.9, 0.06, PALETTE.dark, 2.84, 0.95, -3.72));
  group.add(box(0.3, 0.26, 0.24, PALETTE.brass, 0.8, 1.44, -3.55));

  group.add(box(0.8, 0.9, 0.6, PALETTE.stoneLight, 2.9, 0.45, -2.0, { rough: 0.5 }));
  group.add(box(0.66, 0.06, 0.46, PALETTE.stone, 2.9, 0.92, -2.0, { metal: 0.5 }));

  group.add(cylinder(0.3, 0.24, 0.5, PALETTE.linen, -3.0, 0.25, -1.6, 18));
  group.add(box(1.2, 0.6, 0.5, PALETTE.oakDark, -2.6, 0.3, 0.9));
  group.add(plant(3.9, -3.7, 0.6));
  return group;
}

function outdoor() {
  const group = new THREE.Group();
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    material(0x28392c, { rough: 1 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  group.add(lawn);

  group.add(box(1.4, 0.03, 7.6, 0x4a4a45, -1.4, 0.02, 0, { rough: 1 }));
  for (const z of [-3.0, -1.2, 0.6, 2.4]) {
    group.add(box(1.35, 0.02, 0.9, 0x55554e, -1.4, 0.03, z, { rough: 1 }));
  }

  for (const [x, z] of [
    [2.4, -2.8],
    [2.4, -1.6],
    [2.4, -0.4],
  ]) {
    group.add(box(0.9, 0.95, 1.1, PALETTE.greenDeep, x, 0.48, z, { rough: 1 }));
  }

  group.add(cylinder(0.16, 0.22, 1.6, PALETTE.oakDark, -3.1, 0.8, -2.2, 12));
  group.add(sphere(0.95, PALETTE.greenDeep, -3.1, 2.15, -2.2));
  group.add(sphere(0.6, PALETTE.green, -2.7, 2.6, -1.9));

  group.add(box(1.8, 0.1, 0.5, PALETTE.oak, 2.9, 0.5, 1.9, { rough: 0.6 }));
  group.add(box(1.8, 0.5, 0.1, PALETTE.oak, 2.9, 0.72, 2.13, { rough: 0.6 }));
  for (const x of [2.1, 3.7]) {
    group.add(box(0.08, 0.5, 0.5, PALETTE.dark, x, 0.25, 1.9));
  }

  for (const [x, z, s] of [
    [0.6, 2.6, 0.22],
    [1.1, 2.9, 0.16],
    [-2.6, 2.4, 0.18],
  ]) {
    const stone = sphere(s, PALETTE.stoneLight, x, s * 0.7, z);
    stone.scale.y = 0.55;
    group.add(stone);
  }
  return group;
}

const BUILDERS: Record<Archetype, () => THREE.Group> = {
  kueche: kitchen,
  wohnen: living,
  schlafen: bedroom,
  bad: bathroom,
  flur: hallway,
  nebenraum: utility,
  aussen: outdoor,
};

function shadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(0,0,0,0.55)");
    gradient.addColorStop(0.55, "rgba(0,0,0,0.22)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

export function mountRoomScene(host: HTMLElement, archetype: Archetype): () => void {
  const build = BUILDERS[archetype] ?? kitchen;
  const indoor = archetype !== "aussen";

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.setSize(host.clientWidth || 800, host.clientHeight || 450);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    40,
    (host.clientWidth || 800) / (host.clientHeight || 450),
    0.1,
    100,
  );
  camera.position.set(4.9, 3.15, 5.5);
  camera.lookAt(0, 0.85, 0);

  const ambient = new THREE.AmbientLight(0xcfd8e6, 0.5);
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x232a33, 1.7);
  const key = new THREE.DirectionalLight(0xffe3bd, 2.9);
  key.position.set(5.5, 8.5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 26;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  const fill = new THREE.PointLight(0x9fd0b4, 14, 24, 2);
  fill.position.set(-4.2, 3.2, -3.2);
  const warm = new THREE.PointLight(0xffb95e, 9, 16, 2);
  warm.position.set(2.6, 2.3, 1.6);
  const ceiling = new THREE.PointLight(0xfff0d8, 10, 12, 2);
  ceiling.position.set(0, 2.7, 0.4);
  const daylight = new THREE.PointLight(0xcfe2f0, 9, 12, 2);
  daylight.position.set(-3.1, 1.9, 0.7);
  scene.add(ambient, hemi, key, fill, warm, ceiling, daylight);

  const room = new THREE.Group();
  scene.add(room);

  if (indoor) {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 7.6),
      material(0x252d38, { rough: 0.68 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    room.add(floor);

    // Fugen im Boden: billige Tiefe ohne Textur.
    for (let offset = -3.2; offset <= 3.2; offset += 0.8) {
      room.add(box(7.6, 0.004, 0.012, 0x272f38, 0, 0.002, offset, { rough: 0.9 }));
      room.add(box(0.012, 0.004, 7.6, 0x272f38, offset, 0.002, 0, { rough: 0.9 }));
    }

    room.add(box(7.6, 3, 0.14, PALETTE.wall, 0, 1.5, -3.8, { rough: 0.95 }));
    room.add(box(0.14, 3, 7.6, PALETTE.wall, -3.8, 1.5, 0, { rough: 0.95 }));

    // Sockelleiste und Wandpaneel geben der Fläche Maßstab.
    room.add(box(7.6, 0.9, 0.05, 0x44505e, 0, 0.45, -3.71, { rough: 0.9 }));
    room.add(box(7.6, 0.045, 0.07, 0x505d6d, 0, 0.915, -3.7, { rough: 0.7 }));
    room.add(box(0.05, 0.9, 7.6, 0x44505e, -3.71, 0.45, 0, { rough: 0.9 }));
    room.add(box(7.6, 0.1, 0.06, PALETTE.stoneLight, 0, 0.05, -3.7));
    room.add(box(0.06, 0.1, 7.6, PALETTE.stoneLight, -3.7, 0.05, 0));

    // Fenster an der linken Wand: heller Anker und Tiefe im Bild.
    room.add(box(0.06, 1.55, 2.2, 0x141922, -3.72, 1.78, 0.7));
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 1.38),
      new THREE.MeshBasicMaterial({ color: 0xc4d8e6 }),
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-3.68, 1.78, 0.7);
    room.add(glass);
    room.add(box(0.05, 1.4, 0.05, 0x141922, -3.66, 1.78, 0.7));
    room.add(box(1.9, 0.08, 0.3, PALETTE.stoneLight, -3.55, 0.94, 0.7));
  }

  room.add(build());

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.4,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  let targetRotation = -0.28;
  let rotation = targetRotation;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let targetTilt = 0;
  let tilt = 0;

  const onPointerDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    targetRotation += (event.clientX - lastX) * 0.006;
    targetTilt = Math.max(-0.18, Math.min(0.18, targetTilt + (event.clientY - lastY) * 0.002));
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerUp = (event: PointerEvent) => {
    dragging = false;
    if (renderer.domElement.hasPointerCapture(event.pointerId)) {
      renderer.domElement.releasePointerCapture(event.pointerId);
    }
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointercancel", onPointerUp);

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const clock = new THREE.Clock();
  let frame = 0;
  let renderedFrames = 0;
  let qualityStage = 0;
  const startedAt = performance.now();

  // Schwache GPUs (TV-Browser, integrierte Chips): Schatten und Pixelratio
  // zurücknehmen, statt mit 8 fps zu ruckeln.
  const degrade = () => {
    renderer.shadowMap.enabled = false;
    key.castShadow = false;
    scene.remove(fill, warm);
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      const meshMaterial = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(meshMaterial)) meshMaterial.forEach((entry) => (entry.needsUpdate = true));
      else if (meshMaterial) meshMaterial.needsUpdate = true;
    });
    // Zusätzlich mit reduzierter Auflösung rendern und per CSS hochskalieren.
    renderer.setPixelRatio(1);
    setRenderScale(0.7);
  };

  const setRenderScale = (scale: number) => {
    renderer.setSize(
      Math.round((host.clientWidth || 800) * scale),
      Math.round((host.clientHeight || 450) * scale),
      false,
    );
  };

  const resize = () => {
    const width = host.clientWidth || 800;
    const height = host.clientHeight || 450;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const render = () => {
    frame = requestAnimationFrame(render);
    const elapsed = clock.getElapsedTime();
    renderedFrames += 1;

    const measured = performance.now() - startedAt;
    if (qualityStage === 0 && measured > 1400) {
      qualityStage = 1;
      if (renderedFrames / (measured / 1000) < 30) degrade();
    } else if (qualityStage === 1 && measured > 3000) {
      qualityStage = 2;
      if (renderedFrames / (measured / 1000) < 28) setRenderScale(0.5);
    }

    rotation += (targetRotation - rotation) * 0.08;
    tilt += (targetTilt - tilt) * 0.08;
    room.rotation.y = rotation;
    room.rotation.x = tilt;
    room.position.y = reduced ? 0 : Math.sin(elapsed * 0.55) * 0.025;
    renderer.render(scene, camera);
  };
  render();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("pointerup", onPointerUp);
    renderer.domElement.removeEventListener("pointercancel", onPointerUp);
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const meshMaterial = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(meshMaterial)) meshMaterial.forEach((entry) => entry.dispose());
      else meshMaterial?.dispose();
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}
