"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, Suspense, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useBrettAsset } from "./brett-load";
import { BRETT_MAX_DPR, type BrettProfile } from "@/lib/familieparty/brett-budget";
import {
  BRETT_CAMERA_FOV,
  brettBoardSize,
  brettCameraPose,
  brettFields,
  type BrettCameraMode,
  type BrettLayout,
  type BrettPlacement,
  type BrettPoint,
  brettCameraMoveMs,
} from "@/lib/familieparty/brett-layout";
import { BRETT_SCHLEUSE, BRETT_SCHLEUSE_Y, kursTangente } from "@/lib/familieparty/brett-kurs";
import {
  BRETT_FELD_HOEHE,
  feldGrund,
  gelaende,
  kulisse,
  pfeile,
  schleusenKammer,
  startTor,
} from "./brett-gebaut";
import { FIGUREN_IDS, kloneFigur, useFigurVorlage } from "./figuren-load";
import { SOCKEL_IDS, feldSockelId, feldSymbolPfad, type SockelId } from "@/lib/familieparty/feld-symbole";
import { KULISSEN_IDS, type KulissenId } from "@/lib/familieparty/brett-assets";

/**
 * FamilieParty – die 3D-Bühne des Brettes.
 *
 * Kopfsteinpflaster gibt es hier nicht: ein Spline-Rundkurs, abgeschrägte
 * Plattformen mit Typ-Farbring und Icon, ein echter Neckar mit Böschung und
 * bewegter Fläche, zwei Brücken, fünf Viertelflächen als Landschaft, warmes
 * Licht und ein weicher Golddunst am Horizont. Farben: Hintergrund #0b0d10,
 * Messing #c9a227, Licht #f2efe9, dazu gedämpfte Typfarben – kein Neon.
 *
 * Gezeichnet wird nur, wenn sich etwas ändert: während sich eine Figur bewegt
 * läuft die Bildpumpe, sonst kostet ein ruhendes Brett kein Bild.
 */

export type BrettFeedbackKind = "wurf" | "taler" | "schluessel" | "schleuse" | "shop";

export interface BrettFeedback {
  kind: BrettFeedbackKind;
  token: number;
  die?: number | null;
}

export interface BrettSceneStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  /** Geometrien im Speicher laut renderer.info.memory. */
  geometries: number;
  /** Texturen im Speicher laut renderer.info.memory. */
  textures: number;
}

export interface BrettSceneProps {
  profile: BrettProfile;
  layout: BrettLayout;
  focus: BrettPoint | null;
  reducedMotion: boolean;
  feedback: BrettFeedback | null;
  shadows: boolean;
  shadowMapSize: number;
  cameraMode: BrettCameraMode;
  renderScale: number;
  /** Nähe am Zielfeld: 1 = normal, 1,12 = leicht herangezoomt. */
  zoom?: number;
  /** Wahr, solange sich eine Figur wirklich bewegt; sonst steht das Bild. */
  moving?: boolean;
  /** Ruhige Atmung und minimales Kameraschweben, auch ohne Zug. */
  ambient?: boolean;
  /** Bildpumpe dauerhaft an, damit Bildrate und Zähler messbar sind (QA). */
  continuous?: boolean;
  /** Aktuelle Sparstufe; nur für die Anzeige und die QA. */
  qualityStep?: number;
  onStats?: (stats: BrettSceneStats) => void;
  onFrame?: () => void;
  onReady?: () => void;
}

/**
 * Fehlergrenze um die 3D-Szene: Ein WebGL- oder Modellfehler darf die
 * Spielseite nicht mitnehmen. `BrettLive` zeigt dann die 2D-Silhouette.
 */
export class BrettFehlergrenze extends Component<
  { onFehler: () => void; children: ReactNode },
  { fehler: boolean }
> {
  state = { fehler: false };

  static getDerivedStateFromError(): { fehler: boolean } {
    return { fehler: true };
  }

  componentDidCatch(): void {
    this.props.onFehler();
  }

  render(): ReactNode {
    return this.state.fehler ? null : this.props.children;
  }
}

const BRASS = "#c9a227";
const PLATE_TOP = BRETT_FELD_HOEHE;

/** Feste Farbe als Vertex-Farbe, damit mehrere Teile ein Material teilen. */
function mitFarbe(geometry: THREE.BufferGeometry, farbe: string): THREE.BufferGeometry {
  const c = new THREE.Color(farbe);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    colors[index * 3] = c.r;
    colors[index * 3 + 1] = c.g;
    colors[index * 3 + 2] = c.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Dorthin springt der Taler. */
export const BRETT_COUNTER_POSITION: BrettPoint = { x: -0.02, z: 0.235 };

// --- Icons --------------------------------------------------------------

/**
 * Alle 20 Feld-Symbole in einer Textur: 5 Spalten, 4 Zeilen, je Kachel mit
 * dunkler Platte und dem Kartenmotiv des Feldes. Alle 20 Felder sind damit
 * ein einziges Mesh und ein Zeichenaufruf.
 */
const KACHEL = 128;
const ATLAS_SPALTEN = 5;
const ATLAS_ZEILEN = 4;
const FELD_ANZAHL = 20;
const ICON_ARTEN = Array.from({ length: FELD_ANZAHL }, (_, index) => feldSymbolPfad(index));

let atlas: { textur: THREE.CanvasTexture; stand: number } | null = null;

/** Symbol-Platten für alle 20 Felder; zeichnet neu, sobald ein SVG da ist. */
function iconAtlas(): { textur: THREE.CanvasTexture; stand: number } {
  if (atlas) return atlas;
  const canvas = document.createElement("canvas");
  canvas.width = KACHEL * ATLAS_SPALTEN;
  canvas.height = KACHEL * ATLAS_ZEILEN;
  const ctx = canvas.getContext("2d");
  const textur = new THREE.CanvasTexture(canvas);
  textur.colorSpace = THREE.SRGBColorSpace;
  textur.anisotropy = 4;
  textur.generateMipmaps = false;
  textur.minFilter = THREE.LinearFilter;
  const zustand = { textur, stand: 0 };
  atlas = zustand;
  if (!ctx) return zustand;

  const platte = (x: number, y: number) => {
    ctx.save();
    ctx.translate(x + KACHEL / 2, y + KACHEL / 2);
    ctx.beginPath();
    const radius = 60;
    for (let ecke = 0; ecke < 8; ecke += 1) {
      const winkel = (Math.PI / 4) * ecke + Math.PI / 8;
      const px = Math.cos(winkel) * radius;
      const py = Math.sin(winkel) * radius;
      if (ecke === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#12181e";
    ctx.fill();
    ctx.restore();
  };

  ICON_ARTEN.forEach((pfad, index) => {
    const x = (index % ATLAS_SPALTEN) * KACHEL;
    const y = Math.floor(index / ATLAS_SPALTEN) * KACHEL;
    platte(x, y);
    const bild = new Image();
    bild.onload = () => {
      ctx.drawImage(bild, x + 12, y + 12, KACHEL - 24, KACHEL - 24);
      textur.needsUpdate = true;
      zustand.stand += 1;
    };
    bild.src = pfad;
  });
  textur.needsUpdate = true;
  return zustand;
}

/** Zählt geladene Icons; das Brett zeichnet neu, wenn eines da ist. */
function useIconStand(): number {
  const [stand, setStand] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setStand(atlas?.stand ?? 0);
      if ((atlas?.stand ?? 0) >= ICON_ARTEN.length) window.clearInterval(timer);
    }, 300);
    return () => window.clearInterval(timer);
  }, []);
  return stand;
}

// --- Modell-Helfer ------------------------------------------------------

function ModelMeshes({
  loaded,
  shadows,
  renderOrder,
}: {
  loaded: ReturnType<typeof useBrettAsset>;
  shadows: boolean;
  renderOrder?: number;
}) {
  const meshes = useMemo(
    () =>
      loaded.submeshes.map((sub) => {
        const mesh = new THREE.Mesh(sub.geometry, sub.material);
        mesh.applyMatrix4(sub.matrix);
        mesh.castShadow = shadows && loaded.asset.shadow;
        mesh.receiveShadow = false;
        if (renderOrder !== undefined) mesh.renderOrder = renderOrder;
        return mesh;
      }),
    [loaded, shadows, renderOrder],
  );
  return (
    <>
      {meshes.map((mesh, index) => (
        <primitive key={index} object={mesh} />
      ))}
    </>
  );
}

// --- Landschaft ---------------------------------------------------------

/** Warmes Licht am Horizont: keine harte Kante am Bildrand. */
// Der Dunst liegt als schmaler Streifen am Horizont, nicht über dem ganzen Bild:
// ein voller Bildschirm Shader kostet auf jedem Gerät unnötig Füllrate.
function Dunst() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uDunkel: { value: new THREE.Color("#0b0d10") },
          uGlut: { value: new THREE.Color("#3d2f13") },
          uGold: { value: new THREE.Color("#c9a227") },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uDunkel;
          uniform vec3 uGlut;
          uniform vec3 uGold;
          varying vec2 vUv;
          void main() {
            float hoehe = vUv.y;
            vec3 farbe = mix(uDunkel, uGlut, smoothstep(0.0, 0.72, hoehe));
            float band = exp(-pow((hoehe - 0.34) / 0.24, 2.0));
            float mitte = exp(-pow((vUv.x - 0.5) / 0.46, 2.0));
            farbe += uGold * band * mitte * 0.3;
            gl_FragColor = vec4(farbe, 1.0);
          }
        `,
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh position={[0, 0.34, -2.4]} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[9, 1.9]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/** Gelände, Bodenpfeile, Grundplatte; Fluss und Ufer kommen als GLB. */
function Landschaft({ profile, shadows }: { profile: BrettProfile; shadows: boolean }) {
  const terrain = useMemo(() => gelaende(), []);
  const marken = useMemo(() => pfeile(), []);
  const board = useMemo(() => brettBoardSize(), []);
  const boden = useMemo(() => {
    const unten = mitFarbe(
      new THREE.BoxGeometry(board.width + 0.03, 0.05, board.depth + 0.03).translate(0, -0.028, 0),
      "#0e1216",
    );
    const kante = mitFarbe(
      new THREE.BoxGeometry(board.width + 0.012, 0.004, board.depth + 0.012).translate(0, -0.003, 0),
      "#2a2313",
    );
    const merged = mergeGeometries([unten, kante], false);
    unten.dispose();
    kante.dispose();
    return merged ?? new THREE.BoxGeometry(board.width, 0.05, board.depth);
  }, [board]);

  useEffect(
    () => () => {
      boden.dispose();
      terrain.dispose();
      marken.dispose();
    },
    [boden, terrain, marken],
  );

  return (
    <>
      {/* Grundplatte und Landschaft: je ein Objekt statt vieler Teile. */}
      <mesh geometry={boden} receiveShadow={shadows}>
        <meshLambertMaterial vertexColors />
      </mesh>

      <mesh geometry={terrain} receiveShadow={shadows}>
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>

      <FlussModell profile={profile} />
      <UferModell profile={profile} />

      <mesh geometry={marken} renderOrder={5}>
        <meshBasicMaterial vertexColors transparent opacity={0.72} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Fluss als PBR-GLB: Wasserfläche in Brettkoordinaten. */
function FlussModell({ profile }: { profile: BrettProfile }) {
  const loaded = useBrettAsset("fluss", profile);
  if (loaded.fallback === "silhouette") return null;
  return <ModelMeshes loaded={loaded} shadows={false} renderOrder={2} />;
}

/** Ufer als PBR-GLB: Steinkanten und Steine an beiden Böschungen. */
function UferModell({ profile }: { profile: BrettProfile }) {
  const loaded = useBrettAsset("ufer", profile);
  if (loaded.fallback === "silhouette") return null;
  return <ModelMeshes loaded={loaded} shadows={false} />;
}

/** Der Weg als PBR-GLB: Messingrundkurs und zwei Abkürzungen. */
function Wege({ profile }: { profile: BrettProfile }) {
  const loaded = useBrettAsset("weg", profile);
  if (loaded.fallback === "silhouette") return null;
  return <ModelMeshes loaded={loaded} shadows={false} renderOrder={3} />;
}

/** Flussbett-Höhe in Metern; die Brücken-GLB stehen mit y = 0 auf dieser Höhe. */
const BRETT_BETT_Y = -0.011;

/** Zwei Brücken als GLB: Stein am Ostende, Holz für den Steg. */
function Bruecken({
  profile,
  bruecken,
}: {
  profile: BrettProfile;
  bruecken: BrettLayout["bridges"];
}) {
  const stein = useBrettAsset("bruecke-neckarsteg", profile);
  const holz = useBrettAsset("bruecke-wartberg", profile);
  return (
    <>
      {bruecken.map((bruecke) => {
        const loaded = bruecke.id === "neckarsteg" ? stein : holz;
        if (loaded.fallback === "silhouette") return null;
        return (
          <group
            key={bruecke.id}
            position={[bruecke.x, BRETT_BETT_Y, bruecke.z]}
            rotation={[0, -bruecke.winkel, 0]}
          >
            <ModelMeshes loaded={loaded} shadows={false} />
          </group>
        );
      })}
    </>
  );
}

/**
 * Felder: 20 Feld-Sockel aus acht GLB-Typen (je Typ ein InstancedMesh) und
 * darüber das Symbol des Feldes aus dem Kartenmotiv-Satz. Jede Plattform ist
 * leicht in Laufrichtung gedreht.
 */
const SOCKEL_OBEN = 0.0116;

/** Alle 20 Symbol-Platten als eine Geometrie: ein Zeichenaufruf. */
function iconGeometrie(felder: ReturnType<typeof brettFields>): THREE.BufferGeometry {
  const positionen: number[] = [];
  const uvs: number[] = [];
  const indizes: number[] = [];
  const halb = 0.038;

  felder.forEach((feld, index) => {
    const kachel = Math.max(0, Math.min(FELD_ANZAHL - 1, feld.index));
    const spalte = kachel % ATLAS_SPALTEN;
    const zeile = Math.floor(kachel / ATLAS_SPALTEN);
    const u0 = spalte / ATLAS_SPALTEN;
    const u1 = (spalte + 1) / ATLAS_SPALTEN;
    const v1 = 1 - zeile / ATLAS_ZEILEN;
    const v0 = 1 - (zeile + 1) / ATLAS_ZEILEN;

    const tangente = kursTangente(index / felder.length);
    const yaw = Math.atan2(-tangente.x, -tangente.z);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const y = feld.y + SOCKEL_OBEN;
    const basis = positionen.length / 3;
    const ecken: Array<[number, number, number, number]> = [
      [-halb, -halb, u0, v1],
      [halb, -halb, u1, v1],
      [halb, halb, u1, v0],
      [-halb, halb, u0, v0],
    ];
    for (const [lx, lz, u, v] of ecken) {
      positionen.push(feld.x + lx * cos + lz * sin, y, feld.z - lx * sin + lz * cos);
      uvs.push(u, v);
    }
    indizes.push(basis, basis + 2, basis + 1, basis, basis + 3, basis + 2);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionen, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indizes);
  geometry.computeVertexNormals();
  return geometry;
}

type Feld = ReturnType<typeof brettFields>[number];

/** Ein Sockel-Typ als InstancedMesh; fehlt die Datei, hält der alte Steinboden die Felder. */
function SockelGruppe({
  geladen,
  felder,
  gesamt,
}: {
  geladen: ReturnType<typeof useBrettAsset>;
  felder: Feld[];
  gesamt: number;
}) {
  const meshes = useRef<Array<THREE.InstancedMesh | null>>([]);
  const grund = useMemo(() => feldGrund(0.11), []);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const scale = new THREE.Vector3(1, 1, 1);
    felder.forEach((feld, index) => {
      const tangente = kursTangente(feld.index / gesamt);
      quaternion.setFromAxisAngle(up, Math.atan2(-tangente.x, -tangente.z));
      position.set(feld.x, feld.y, feld.z);
      matrix.compose(position, quaternion, scale);
      for (const mesh of meshes.current) mesh?.setMatrixAt(index, matrix);
    });
    for (const mesh of meshes.current) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [felder, geladen, gesamt]);

  useEffect(() => () => grund.dispose(), [grund]);

  if (felder.length === 0) return null;
  if (geladen.fallback === "silhouette" || geladen.submeshes.length === 0) {
    return (
      <instancedMesh
        ref={(node) => {
          meshes.current[0] = node;
        }}
        args={[undefined, undefined, felder.length]}
        geometry={grund}
        frustumCulled
      >
        <meshLambertMaterial color="#8f8878" />
      </instancedMesh>
    );
  }
  return (
    <>
      {geladen.submeshes.map((sub, index) => (
        <instancedMesh
          key={index}
          ref={(node) => {
            meshes.current[index] = node;
          }}
          args={[undefined, undefined, felder.length]}
          geometry={sub.geometry}
          material={sub.material}
          frustumCulled
        />
      ))}
    </>
  );
}

/**
 * Alle 20 Sockel als eine Geometrie mit einem Material: ein Zeichenaufruf
 * statt acht. Die acht Welle-G-Dateien teilen dieselbe Steintextur und
 * dieselben Materialwerte; die Typfarbe steckt in den Vertexfarben.
 */
function sockelVerschmelzen(
  geladen: Record<SockelId, ReturnType<typeof useBrettAsset>>,
  felder: Feld[],
): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
  if (felder.length === 0) return null;
  const teile: THREE.BufferGeometry[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3(1, 1, 1);
  for (const feld of felder) {
    const id = feldSockelId(feld.effect);
    const asset = geladen[id];
    if (asset.fallback === "silhouette" || asset.submeshes.length !== 1) return null;
    const tangente = kursTangente(feld.index / felder.length);
    quaternion.setFromAxisAngle(up, Math.atan2(-tangente.x, -tangente.z));
    position.set(feld.x, feld.y, feld.z);
    matrix.compose(position, quaternion, scale);
    teile.push(asset.submeshes[0].geometry.clone().applyMatrix4(matrix));
  }
  const geometry = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!geometry) return null;
  const erste = geladen[feldSockelId(felder[0].effect)];
  return { geometry, material: erste.submeshes[0].material };
}

function Sockel({ profile }: { profile: BrettProfile }) {
  const felder = useMemo(() => brettFields(), []);
  const s01 = useBrettAsset("sockel-01", profile);
  const s02 = useBrettAsset("sockel-02", profile);
  const s03 = useBrettAsset("sockel-03", profile);
  const s04 = useBrettAsset("sockel-04", profile);
  const s05 = useBrettAsset("sockel-05", profile);
  const s06 = useBrettAsset("sockel-06", profile);
  const s07 = useBrettAsset("sockel-07", profile);
  const s08 = useBrettAsset("sockel-08", profile);
  const geladen: Record<SockelId, ReturnType<typeof useBrettAsset>> = {
    "sockel-01": s01,
    "sockel-02": s02,
    "sockel-03": s03,
    "sockel-04": s04,
    "sockel-05": s05,
    "sockel-06": s06,
    "sockel-07": s07,
    "sockel-08": s08,
  };
  const verschmolzen = useMemo(
    () => sockelVerschmelzen(geladen, felder),
    // Die acht Lade-Datensätze sind stabil, sobald sie geladen sind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s01, s02, s03, s04, s05, s06, s07, s08, felder],
  );
  useEffect(() => () => verschmolzen?.geometry.dispose(), [verschmolzen]);

  if (verschmolzen) {
    return (
      <mesh
        geometry={verschmolzen.geometry}
        material={verschmolzen.material}
        frustumCulled
      />
    );
  }
  return (
    <>
      {SOCKEL_IDS.map((id) => (
        <SockelGruppe
          key={id}
          geladen={geladen[id]}
          felder={felder.filter((feld) => feldSockelId(feld.effect) === id)}
          gesamt={felder.length}
        />
      ))}
    </>
  );
}

function Felder({ profile }: { profile: BrettProfile }) {
  const felder = useMemo(() => brettFields(), []);
  const platten = useMemo(() => iconGeometrie(felder), [felder]);
  const atlasDaten = useMemo(() => iconAtlas(), []);
  const stand = useIconStand();

  return (
    <>
      <Sockel profile={profile} />
      <mesh geometry={platten} renderOrder={4} frustumCulled>
        <meshBasicMaterial map={atlasDaten.textur} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <RepaintStand stand={stand} />
    </>
  );
}

function RepaintStand({ stand }: { stand: number }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (stand >= 0) invalidate();
  }, [stand, invalidate]);
  return null;
}

/**
 * Welle I: zehn Kulissen-Typen (Gebäude, Marktstände, Straßenmöbel, Brunnen,
 * Uferkran) als je ein InstancedMesh. Fehlt eine Datei, bleibt der Platz leer;
 * die alte Sammel-Kulisse deckt Bäume, Weinberge und Boote weiter ab.
 */
function KulissenGruppe({
  geladen,
  kulissen,
  shadows,
}: {
  geladen: ReturnType<typeof useBrettAsset>;
  kulissen: BrettLayout["kulissen"];
  shadows: boolean;
}) {
  const meshes = useRef<Array<THREE.InstancedMesh | null>>([]);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const scale = new THREE.Vector3();
    kulissen.forEach((eintrag, index) => {
      quaternion.setFromAxisAngle(up, eintrag.rotationY);
      position.set(eintrag.x, eintrag.y, eintrag.z);
      scale.setScalar(eintrag.scale);
      matrix.compose(position, quaternion, scale);
      for (const mesh of meshes.current) mesh?.setMatrixAt(index, matrix);
    });
    for (const mesh of meshes.current) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [kulissen, geladen]);

  if (kulissen.length === 0) return null;
  if (geladen.fallback === "silhouette" || geladen.submeshes.length === 0) return null;
  return (
    <>
      {geladen.submeshes.map((sub, index) => (
        <instancedMesh
          key={index}
          ref={(node) => {
            meshes.current[index] = node;
          }}
          args={[undefined, undefined, kulissen.length]}
          geometry={sub.geometry}
          material={sub.material}
          castShadow={shadows && geladen.asset.shadow}
          frustumCulled
        />
      ))}
    </>
  );
}

/**
 * Alle 18 Kulissen-Instanzen als eine Geometrie mit einem Material: ein
 * Zeichenaufruf statt zehn. Die zehn Welle-I-Dateien teilen dieselbe
 * Steintextur und dieselben Materialwerte; die Farben stehen in den
 * Vertexfarben. Fehlt eine Datei, bleibt die bisherige Instancing-Gruppe.
 */
function kulissenVerschmelzen(
  geladen: Record<KulissenId, ReturnType<typeof useBrettAsset>>,
  kulissen: BrettLayout["kulissen"],
): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
  if (kulissen.length === 0) return null;
  const teile: THREE.BufferGeometry[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  for (const eintrag of kulissen) {
    const asset = geladen[eintrag.id];
    if (asset.fallback === "silhouette" || asset.submeshes.length !== 1) return null;
    quaternion.setFromAxisAngle(up, eintrag.rotationY);
    position.set(eintrag.x, eintrag.y, eintrag.z);
    scale.setScalar(eintrag.scale);
    matrix.compose(position, quaternion, scale);
    teile.push(asset.submeshes[0].geometry.clone().applyMatrix4(matrix));
  }
  const geometry = mergeGeometries(teile, false);
  for (const teil of teile) teil.dispose();
  if (!geometry) return null;
  return { geometry, material: geladen[kulissen[0].id].submeshes[0].material };
}

function Kulissen({
  profile,
  shadows,
  kulissen,
}: {
  profile: BrettProfile;
  shadows: boolean;
  kulissen: BrettLayout["kulissen"];
}) {
  const k01 = useBrettAsset("kulisse-01", profile);
  const k02 = useBrettAsset("kulisse-02", profile);
  const k03 = useBrettAsset("kulisse-03", profile);
  const k04 = useBrettAsset("kulisse-04", profile);
  const k05 = useBrettAsset("kulisse-05", profile);
  const k06 = useBrettAsset("kulisse-06", profile);
  const k07 = useBrettAsset("kulisse-07", profile);
  const k08 = useBrettAsset("kulisse-08", profile);
  const k09 = useBrettAsset("kulisse-09", profile);
  const k10 = useBrettAsset("kulisse-10", profile);
  const geladen: Record<KulissenId, ReturnType<typeof useBrettAsset>> = {
    "kulisse-01": k01,
    "kulisse-02": k02,
    "kulisse-03": k03,
    "kulisse-04": k04,
    "kulisse-05": k05,
    "kulisse-06": k06,
    "kulisse-07": k07,
    "kulisse-08": k08,
    "kulisse-09": k09,
    "kulisse-10": k10,
  };
  const verschmolzen = useMemo(
    () => kulissenVerschmelzen(geladen, kulissen),
    // Die zehn Lade-Datensätze sind stabil, sobald sie geladen sind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [k01, k02, k03, k04, k05, k06, k07, k08, k09, k10, kulissen],
  );
  useEffect(() => () => verschmolzen?.geometry.dispose(), [verschmolzen]);

  if (verschmolzen) {
    return (
      <mesh
        geometry={verschmolzen.geometry}
        material={verschmolzen.material}
        castShadow={shadows}
        frustumCulled
      />
    );
  }
  return (
    <>
      {KULISSEN_IDS.map((id) => (
        <KulissenGruppe
          key={id}
          geladen={geladen[id]}
          kulissen={kulissen.filter((eintrag) => eintrag.id === id)}
          shadows={shadows}
        />
      ))}
    </>
  );
}

/** Starttor an Feld 1. */
function Starttor() {
  const teile = useMemo(() => startTor(), []);
  const tor = useMemo(() => {
    const holz = mitFarbe(teile.holz, "#e0cfae");
    const messing = mitFarbe(teile.messing, "#e8cf83");
    const merged = mergeGeometries([holz, messing], false);
    if (!merged) return holz;
    holz.dispose();
    messing.dispose();
    return merged;
  }, [teile]);
  useEffect(() => () => tor.dispose(), [tor]);
  return (
    <mesh geometry={tor}>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}

/** Kulisse mit Heilbronner Motiven am Weg, dazu die zwei Wegweiser als GLB. */
function Kulisse({
  profile,
  shadows,
  landmarks,
}: {
  profile: BrettProfile;
  shadows: boolean;
  landmarks: BrettLayout["landmarks"];
}) {
  const steine = useMemo(() => kulisse(), []);
  const kammer = useMemo(() => schleusenKammer(), []);
  const kulisseGeometrie = useMemo(() => {
    const kammerFarbe = mitFarbe(kammer, "#cfc6b6");
    const merged = mergeGeometries([steine, kammerFarbe], false);
    if (!merged) return steine;
    steine.dispose();
    kammerFarbe.dispose();
    return merged;
  }, [steine, kammer]);
  const neckarsteg = useBrettAsset("schild-neckarsteg", profile);
  const wartberg = useBrettAsset("schild-wartberg", profile);
  const wegweiser = useMemo(
    () =>
      landmarks.filter(
        (landmark) =>
          landmark.kind === "schild-neckarsteg" || landmark.kind === "schild-wartberg",
      ),
    [landmarks],
  );

  useEffect(() => () => kulisseGeometrie.dispose(), [kulisseGeometrie]);

  return (
    <>
      <mesh geometry={kulisseGeometrie} castShadow={shadows} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      {wegweiser.map((landmark, index) => {
        const loaded = landmark.kind === "schild-neckarsteg" ? neckarsteg : wartberg;
        if (loaded.fallback === "silhouette") return null;
        return (
          <group
            key={`${landmark.kind}-${index}`}
            position={[landmark.x, landmark.y, landmark.z]}
            rotation={[0, landmark.rotationY, 0]}
            scale={landmark.scale}
          >
            <ModelMeshes loaded={loaded} shadows={shadows} />
          </group>
        );
      })}
    </>
  );
}

/** Das Finale: Schleuse Horkheim mit Messingkranz im Wasser. */
function Schleuse({ profile, shadows }: { profile: BrettProfile; shadows: boolean }) {
  const ring = useMemo(() => {
    const aussen = mitFarbe(new THREE.RingGeometry(0.075, 0.086, 40), BRASS);
    const innen = mitFarbe(new THREE.RingGeometry(0.105, 0.112, 40), "#f2efe9");
    const merged = mergeGeometries([aussen, innen], false);
    if (!merged) return aussen;
    aussen.dispose();
    innen.dispose();
    return merged;
  }, []);
  useEffect(() => () => ring.dispose(), [ring]);
  return (
    <group position={[BRETT_SCHLEUSE.x, BRETT_SCHLEUSE_Y - 0.004, BRETT_SCHLEUSE.z]} rotation={[0, 0.06, 0]}>
      <Suspense fallback={null}>
        <FinaleModel profile={profile} shadows={shadows} />
      </Suspense>
      <mesh geometry={ring} position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <meshBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} />
      </mesh>
    </group>
  );
}

function FinaleModel({ profile, shadows }: { profile: BrettProfile; shadows: boolean }) {
  const loaded = useBrettAsset("finale-schleuse-horkheim", profile);
  if (loaded.fallback === "silhouette") return null;
  return <ModelMeshes loaded={loaded} shadows={shadows} />;
}

function Schatten({ layout }: { layout: BrettLayout }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const node = mesh.current;
    if (!node) return;
    const dummy = new THREE.Object3D();
    layout.figures.forEach((figure, index) => {
      dummy.position.set(figure.x, figure.y + PLATE_TOP + 0.0014, figure.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      node.setMatrixAt(index, dummy.matrix);
    });
    node.instanceMatrix.needsUpdate = true;
    node.computeBoundingSphere();
  }, [layout.figures]);

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, layout.figures.length]}
      frustumCulled
      renderOrder={6}
    >
      <circleGeometry args={[0.031, 16]} />
      <meshBasicMaterial color="#05070a" transparent opacity={0.45} depthWrite={false} />
    </instancedMesh>
  );
}

function Staub({ layout, animating }: { layout: BrettLayout; animating: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const active = layout.figures.find((figure) => figure.active) ?? null;

  useFrame((state) => {
    const node = mesh.current;
    if (!node) return;
    node.visible = Boolean(active && animating);
    if (!active || !animating) return;
    const t = state.clock.elapsedTime;
    const hop = Math.abs(Math.sin(t * 3.2)) * 0.012;
    const basis = active.y + PLATE_TOP;
    const dummy = new THREE.Object3D();
    [-0.018, 0.012, 0.026].forEach((x, index) => {
      dummy.position.set(active.x + x, basis + 0.003 + index * 0.002 + hop * 0.4, active.z + 0.008);
      dummy.updateMatrix();
      node.setMatrixAt(index, dummy.matrix);
    });
    node.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 3]} frustumCulled={false} visible={false}>
      <circleGeometry args={[0.008, 10]} />
      <meshBasicMaterial color="#d7c6a2" transparent opacity={0.26} depthWrite={false} />
    </instancedMesh>
  );
}

/**
 * Eine Spielfigur aus dem Welle-H-Paket: skinned Mesh mit PBR-Material,
 * Idle-Animation im Stand und Walk-Animation, während die Figur zieht.
 */
function FigurSpieler({
  figure,
  index,
  profile,
  animating,
}: {
  figure: BrettLayout["figures"][number];
  index: number;
  profile: BrettProfile;
  animating: boolean;
}) {
  const id = FIGUREN_IDS[index % FIGUREN_IDS.length];
  const vorlage = useFigurVorlage(id, profile);
  const root = useMemo(() => kloneFigur(vorlage), [vorlage]);
  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const clips = useMemo(() => {
    const walk = vorlage.clips.find((clip) => /walk/i.test(clip.name)) ?? null;
    const idle = vorlage.clips.find((clip) => /idle/i.test(clip.name)) ?? null;
    return {
      walk: walk ? mixer.clipAction(walk) : null,
      idle: idle ? mixer.clipAction(idle) : null,
    };
  }, [mixer, vorlage]);
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const laeuft = animating && figure.active;

  // Neue Figur ist geladen: kurze Bildpumpe, damit sie im ruhenden Brett
  // sofort gezeichnet wird und die Messwerte den Endstand zeigen.
  useEffect(() => {
    let frame = 0;
    const started = performance.now();
    const loop = () => {
      invalidate();
      if (performance.now() - started < 1800) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [invalidate, root]);

  useEffect(() => {
    const aktiv = laeuft ? clips.walk : clips.idle;
    const ruhig = laeuft ? clips.idle : clips.walk;
    ruhig?.stop();
    if (!aktiv) return;
    aktiv.reset();
    aktiv.setLoop(THREE.LoopRepeat, Infinity);
    aktiv.play();
    return () => {
      aktiv.stop();
    };
  }, [clips, laeuft]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  useFrame((state, delta) => {
    const node = group.current;
    if (node) {
      const t = state.clock.elapsedTime;
      const hop = laeuft ? Math.abs(Math.sin(t * 6.4)) * 0.006 : Math.sin(t * 1.8) * 0.0012;
      node.position.set(figure.x, figure.y + PLATE_TOP + hop, figure.z);
    }
    mixer.update(Math.min(delta, 0.1));
  });

  return (
    <group ref={group} position={[figure.x, figure.y + PLATE_TOP, figure.z]}>
      <primitive object={root} />
    </group>
  );
}

/**
 * Fokus-Spot: ein warmes Spotlight folgt der aktiven Figur. Es hebt die
 * Person am Zug hervor, ohne die Figur selbst umzufärben.
 */
function FokusSpot({ layout }: { layout: BrettLayout }) {
  const light = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const active = layout.figures.find((figure) => figure.active) ?? null;
  const x = active?.x ?? 0;
  const y = (active?.y ?? 0) + PLATE_TOP;
  const z = active?.z ?? 0;

  useEffect(() => {
    const node = light.current;
    if (node) node.target = target;
  }, [target, active]);

  useEffect(() => {
    target.position.set(x, y + 0.035, z);
    target.updateMatrixWorld(true);
    light.current?.updateMatrixWorld(true);
  }, [x, y, z, target]);

  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={light}
        position={[x, y + 0.44, z + 0.18]}
        color="#ffe6bf"
        intensity={1.15}
        angle={0.34}
        penumbra={0.85}
        distance={1.3}
        decay={1.2}
      />
    </>
  );
}

function Figuren({ layout, animating, profile }: { layout: BrettLayout; animating: boolean; profile: BrettProfile }) {
  const ring = useRef<THREE.Mesh>(null);
  const active = layout.figures.find((figure) => figure.active) ?? null;

  useFrame((state) => {
    if (ring.current && active) {
      const t = state.clock.elapsedTime;
      const puls = 1 + Math.sin(t * 2.2) * 0.06;
      ring.current.scale.setScalar(puls);
      const material = ring.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.5 + Math.sin(t * 2.2) * 0.12;
    }
  });

  return (
    <>
      <Schatten layout={layout} />
      <FokusSpot layout={layout} />
      {layout.figures.map((figure, index) => (
        <FigurSpieler
          key={figure.id}
          figure={figure}
          index={index}
          profile={profile}
          animating={animating}
        />
      ))}
      {active ? (
        <mesh
          ref={ring}
          position={[active.x, active.y + PLATE_TOP + 0.0018, active.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={7}
        >
          <ringGeometry args={[0.032, 0.047, 32]} />
          <meshBasicMaterial
            color="#f2d38a"
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ) : null}
      <Staub layout={layout} animating={animating} />
    </>
  );
}

function useEventClock(feedback: BrettFeedback | null, kind: BrettFeedbackKind) {
  const started = useRef(0);
  const token = feedback?.kind === kind ? feedback.token : 0;
  useEffect(() => {
    if (token > 0) started.current = performance.now();
  }, [token]);
  return started;
}

const DIE_SIZE = 0.0104;
const DIE_HALF = DIE_SIZE / 2;
const PIP_RADIUS = 0.00072;
const PIP_OFFSET = 0.0029;
const PIP_FACES: Array<{
  position: [number, number, number];
  rotation: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  pips: Array<[number, number]>;
}> = [
  { position: [0, 0, DIE_HALF + 0.0002], rotation: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], pips: [[0, 0]] },
  { position: [0, 0, -DIE_HALF - 0.0002], rotation: [0, Math.PI, 0], u: [-1, 0, 0], v: [0, 1, 0], pips: [[-1, -1], [1, 1]] },
  { position: [DIE_HALF + 0.0002, 0, 0], rotation: [0, Math.PI / 2, 0], u: [0, 0, -1], v: [0, 1, 0], pips: [[-1, -1], [0, 0], [1, 1]] },
  { position: [-DIE_HALF - 0.0002, 0, 0], rotation: [0, -Math.PI / 2, 0], u: [0, 0, 1], v: [0, 1, 0], pips: [[-1, -1], [-1, 1], [1, -1], [1, 1]] },
  { position: [0, DIE_HALF + 0.0002, 0], rotation: [-Math.PI / 2, 0, 0], u: [1, 0, 0], v: [0, 0, -1], pips: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]] },
  { position: [0, -DIE_HALF - 0.0002, 0], rotation: [Math.PI / 2, 0, 0], u: [1, 0, 0], v: [0, 0, 1], pips: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] },
];

/**
 * Würfel ohne 30.000-Dreiecke-Modell: ein Kasten und 21 Punkte, zwei
 * Zeichenaufrufe. Die Punkte sitzen fest am Kasten und drehen mit ihm.
 */
function DiceProp({
  placement,
  feedback,
}: {
  placement: BrettPlacement;
  feedback: BrettFeedback | null;
}) {
  const group = useRef<THREE.Group>(null);
  const pips = useRef<THREE.InstancedMesh>(null);
  const started = useEventClock(feedback, "wurf");

  useEffect(() => {
    const mesh = pips.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    let index = 0;
    for (const face of PIP_FACES) {
      for (const [x, y] of face.pips) {
        dummy.position.set(
          face.position[0] + face.u[0] * x * PIP_OFFSET + face.v[0] * y * PIP_OFFSET,
          face.position[1] + face.u[1] * x * PIP_OFFSET + face.v[1] * y * PIP_OFFSET,
          face.position[2] + face.u[2] * x * PIP_OFFSET + face.v[2] * y * PIP_OFFSET,
        );
        dummy.rotation.set(...face.rotation);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        index += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const elapsed = started.current > 0 ? performance.now() - started.current : Infinity;
    const t = Math.min(1, elapsed / 760);
    const basis = (placement.y ?? 0) + DIE_HALF;
    node.position.set(placement.x, basis, placement.z);
    node.rotation.set(0, placement.rotationY, 0);
    if (elapsed < 760) {
      node.position.y = basis + Math.sin(Math.min(1, elapsed / 340) * Math.PI) * 0.06;
      node.rotation.y = placement.rotationY + t * Math.PI * 4;
      node.rotation.x = t * 0.5;
    }
  });

  return (
    <group ref={group}>
      <mesh>
        <boxGeometry args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} />
        <meshLambertMaterial color="#f2efe9" />
      </mesh>
      <instancedMesh ref={pips} args={[undefined, undefined, 21]} frustumCulled={false}>
        <circleGeometry args={[PIP_RADIUS, 6]} />
        <meshBasicMaterial color="#15181c" />
      </instancedMesh>
    </group>
  );
}

function CoinProp({
  placement,
  profile,
  shadows,
  feedback,
}: {
  placement: BrettPlacement;
  profile: BrettProfile;
  shadows: boolean;
  feedback: BrettFeedback | null;
}) {
  const loaded = useBrettAsset("taler", profile);
  const group = useRef<THREE.Group>(null);
  const progress = useRef(0);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const want = feedback?.kind === "taler" ? 1 : 0;
    progress.current += (want - progress.current) * Math.min(1, delta * 9);
    const ease = progress.current;
    node.position.set(
      THREE.MathUtils.lerp(placement.x, BRETT_COUNTER_POSITION.x, ease),
      Math.sin(ease * Math.PI) * 0.07 + (placement.y ?? 0),
      THREE.MathUtils.lerp(placement.z, BRETT_COUNTER_POSITION.z, ease),
    );
    node.rotation.y = placement.rotationY + ease * Math.PI * 2;
  });

  if (loaded.fallback === "silhouette") return null;
  return (
    <group ref={group}>
      <ModelMeshes loaded={loaded} shadows={shadows} />
    </group>
  );
}

function KeyProp({
  placement,
  profile,
  shadows,
  feedback,
}: {
  placement: BrettPlacement;
  profile: BrettProfile;
  shadows: boolean;
  feedback: BrettFeedback | null;
}) {
  const loaded = useBrettAsset("schluessel", profile);
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const started = useEventClock(feedback, "schluessel");

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const elapsed = started.current > 0 ? performance.now() - started.current : Infinity;
    const t = Math.min(1, elapsed / 600);
    node.position.set(placement.x, (placement.y ?? 0) + 0.004, placement.z);
    node.rotation.set(0, placement.rotationY + t * Math.PI * 2, 0);
    if (ring.current) {
      const material = ring.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.2 + (elapsed < 600 ? Math.sin(t * Math.PI) * 0.6 : 0);
    }
  });

  return (
    <>
      <mesh
        ref={ring}
        position={[placement.x, (placement.y ?? 0) + 0.013, placement.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.03, 0.038, 28]} />
        <meshBasicMaterial color={BRASS} transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <group ref={group}>
        {loaded.fallback === "silhouette" ? null : <ModelMeshes loaded={loaded} shadows={shadows} />}
      </group>
    </>
  );
}

function CameraRig({
  focus,
  duration,
  mode,
  zoom = 1,
  ambient = false,
}: {
  focus: BrettPoint | null;
  duration: number;
  mode: BrettCameraMode;
  zoom?: number;
  ambient?: boolean;
}) {
  const { camera, size } = useThree();
  const aspect = size.height > 0 ? size.width / size.height : 16 / 9;
  const animation = useRef<{
    fromPosition: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toPosition: THREE.Vector3;
    toTarget: THREE.Vector3;
    start: number;
    duration: number;
  } | null>(null);
  const target = useRef(new THREE.Vector3(0, 0.03, 0));
  const base = useRef(new THREE.Vector3());

  useEffect(() => {
    const pose = brettCameraPose(focus, aspect, mode, zoom);
    const toPosition = new THREE.Vector3(...pose.position);
    const toTarget = new THREE.Vector3(...pose.target);
    animation.current = {
      fromPosition: camera.position.clone(),
      fromTarget: target.current.clone(),
      toPosition,
      toTarget,
      start: performance.now(),
      duration,
    };
    base.current.copy(toPosition);
    if (duration <= 0) {
      camera.position.copy(toPosition);
      target.current.copy(toTarget);
      camera.lookAt(target.current);
    }
  }, [camera, duration, focus?.x, focus?.z, aspect, mode, zoom]);

  useFrame((state) => {
    const current = animation.current;
    if (current) {
      const t = current.duration <= 0 ? 1 : Math.min(1, (performance.now() - current.start) / current.duration);
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(current.fromPosition, current.toPosition, eased);
      target.current.lerpVectors(current.fromTarget, current.toTarget, eased);
      camera.lookAt(target.current);
      if (t >= 1) animation.current = null;
      return;
    }
    if (ambient) {
      // Kamera schwebt minimal um ihre Ruhelage; kein Aufsummieren.
      camera.position.x = base.current.x + Math.sin(state.clock.elapsedTime * 0.23) * 0.0007;
      camera.position.y = base.current.y + Math.sin(state.clock.elapsedTime * 0.31) * 0.0005;
      camera.lookAt(target.current);
    }
  });

  return null;
}

/** Fordert nur dann neue Bilder an, wenn sich etwas bewegt. */
function FramePump({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!active) return;
    let frame = requestAnimationFrame(function loop() {
      invalidate();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, invalidate]);

  return null;
}

/** Ein einzelnes Bild, wenn sich der sichtbare Stand ändert. */
function Repaint({ a, b }: { a: unknown; b: unknown }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [a, b, invalidate]);
  return null;
}

function StatsWatcher({
  onStats,
  onFrame,
  onReady,
}: {
  onStats?: (stats: BrettSceneStats) => void;
  onFrame?: () => void;
  onReady?: () => void;
}) {
  const { gl } = useThree();
  const frames = useRef(0);
  const last = useRef(performance.now());
  const ready = useRef(false);
  const lastCounts = useRef("");

  useFrame(() => {
    onFrame?.();
    if (!ready.current) {
      ready.current = true;
      onReady?.();
    }
    const now = performance.now();
    // Nach einer Pause (On-Demand-Rendering) ist die alte Bildrate nicht
    // mehr gültig. Erst wieder messen, wenn Bilder wirklich laufen.
    if (now - last.current > 500) {
      frames.current = 0;
      last.current = now;
      return;
    }
    frames.current += 1;
    const calls = gl.info.render.calls;
    const triangles = gl.info.render.triangles;
    const geometries = gl.info.memory.geometries;
    const textures = gl.info.memory.textures;
    const counts = `${calls}:${triangles}`;
    const span = now - last.current;
    // Ändern sich Dreiecke oder Draw Calls (Figur lädt, Sparstufe greift),
    // sofort melden – auch wenn in langsamem Rendering noch keine Sekunde voll ist.
    if (span < 1000 && counts === lastCounts.current) return;
    const fps = span > 0 ? (frames.current * 1000) / span : 0;
    frames.current = 0;
    last.current = now;
    lastCounts.current = counts;
    onStats?.({
      fps: Math.round(fps * 10) / 10,
      drawCalls: calls,
      triangles,
      geometries,
      textures,
    });
  });

  return null;
}

/** Warmes Hauptlicht aus Südwest, kühler Himmelsrest, Messing von hinten. */
function Lights({ shadows, shadowMapSize }: { shadows: boolean; shadowMapSize: number }) {
  return (
    <>
      <hemisphereLight args={["#f7ecd8", "#1c2429", 2.4]} />
      <directionalLight
        position={[0.9, 1.2, 1.1]}
        intensity={2.5}
        color="#ffe6bf"
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-0.85}
        shadow-camera-right={0.85}
        shadow-camera-top={0.65}
        shadow-camera-bottom={-0.65}
        shadow-camera-near={0.1}
        shadow-camera-far={4}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-1, 0.7, -0.9]} intensity={0.8} color={BRASS} />
    </>
  );
}

function SceneContent({
  profile,
  layout,
  focus,
  reducedMotion,
  feedback,
  shadows,
  shadowMapSize,
  cameraMode,
  onStats,
  onFrame,
  onReady,
  animating,
  zoom = 1,
  ambient = false,
  continuous = false,
}: BrettSceneProps & { animating: boolean }) {
  const cameraDuration = brettCameraMoveMs(profile, reducedMotion);
  const showCoin = feedback?.kind === "taler";
  const showKey = feedback?.kind === "schluessel";
  return (
    <>
      <Dunst />
      <CameraRig
        focus={focus}
        duration={cameraDuration}
        mode={cameraMode}
        zoom={reducedMotion ? 1 : zoom}
        ambient={ambient && !reducedMotion}
      />
      <Lights shadows={shadows} shadowMapSize={shadowMapSize} />

      <Suspense fallback={null}>
        <Landschaft profile={profile} shadows={shadows} />
        <Wege profile={profile} />
        <Bruecken profile={profile} bruecken={layout.bridges} />
        <Felder profile={profile} />
        <Starttor />
        <Kulisse profile={profile} shadows={shadows} landmarks={layout.landmarks} />
        <Kulissen profile={profile} shadows={shadows} kulissen={layout.kulissen} />
        <Schleuse profile={profile} shadows={shadows} />
        <Figuren layout={layout} animating={animating} profile={profile} />

        {layout.dice ? <DiceProp placement={layout.dice} feedback={feedback} /> : null}

        {showCoin && layout.coins[0] ? (
          <CoinProp placement={layout.coins[0]} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}
        {layout.silhouettes.map((placement, index) => (
          <mesh
            key={`silhouette-${index}`}
            position={[placement.x, (placement.y ?? 0) + 0.014, placement.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.02, 0.03, 24]} />
            <meshBasicMaterial color={BRASS} transparent opacity={0.5} depthWrite={false} />
          </mesh>
        ))}

        {showKey && layout.key ? (
          <KeyProp placement={layout.key} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}

        <StatsWatcher onStats={onStats} onFrame={onFrame} onReady={onReady} />
        <Repaint a={layout} b={animating} />
      </Suspense>
    </>
  );
}

export default memo(function BrettScene(props: BrettSceneProps) {
  // Kurz nach Kamera-, Rückmelde- oder Schattenwechsel laufen Bilder: die
  // Kamera fährt, neue Modelle werden sichtbar. Danach zeichnet die Szene nur
  // noch, wenn sich eine Figur bewegt oder der sichtbare Stand wechselt.
  const [ruhePumpe, setRuhePumpe] = useState(true);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setRuhePumpe(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRuhePumpe(false), 1300);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [props.focus, props.feedback, props.cameraMode, props.shadows, props.reducedMotion, props.zoom]);

  const moving = props.moving === true && !props.reducedMotion;
  const ambient = props.ambient === true && !props.reducedMotion;

  return (
    <Canvas
      frameloop={ambient || props.continuous ? "always" : "demand"}
      dpr={Math.min(BRETT_MAX_DPR, Math.max(0.25, props.renderScale))}
      flat
      shadows={props.shadows ? { type: THREE.PCFShadowMap } : false}
      camera={{
        fov: BRETT_CAMERA_FOV,
        position: brettCameraPose(props.focus, 16 / 9, props.cameraMode).position,
        near: 0.01,
        far: 14,
      }}
      gl={{
        // Kein MSAA: das Bild wird ohnehin aus 0,75-facher Auflösung hochgezogen.
        antialias: false,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl, scene }) => {
        // Pixeldichte hart begrenzen: 4K-/Retina-Geräte sollen nicht 3-fach zeichnen.
        gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, BRETT_MAX_DPR, gl.getPixelRatio()));
        gl.setClearColor(new THREE.Color("#0b0d10"), 1);
        // Warmer Dunst statt schwarzer Wand: der Rand läuft weich aus.
        scene.fog = new THREE.Fog("#1a150d", 2.3, 3.9);
      }}
      data-quality={props.qualityStep ?? 0}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <SceneContent {...props} animating={moving} />
      <FramePump active={moving || ruhePumpe || props.continuous === true} />
    </Canvas>
  );
});
