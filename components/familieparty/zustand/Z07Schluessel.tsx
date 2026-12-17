"use client";

/**
 * Z-07 Schlüssel-Ereignis: der vorhandene GLB-Schlüssel dreht sich ein,
 * dazu ein Lichtkegel und die Farbe der Schlüsselart. Ohne WebGL oder
 * bei Ladefehler steht das eigene SVG im selben Rahmen.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./zustand.module.css";

export type SchluesselArt = "golden" | "haus" | "rostig";

const VARIANTE: Record<SchluesselArt, { farbe: string; titel: string; icon: string }> = {
  golden: {
    farbe: "#c9a227",
    titel: "Goldener Schlüssel",
    icon: "/assets/familieparty/currency/schluessel-golden.svg",
  },
  haus: {
    farbe: "#f2efe9",
    titel: "Hausschlüssel",
    icon: "/assets/familieparty/currency/schluessel-haus.svg",
  },
  rostig: {
    farbe: "#b4553f",
    titel: "Rostiger Schlüssel",
    icon: "/assets/familieparty/currency/schluessel-rostig.svg",
  },
};

const GLB_URL = "/assets/familieparty3d/schluessel.glb";

function Schluessel3D({ farbe }: { farbe: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dispose = () => {};
    let abgebrochen = false;
    void (async () => {
      try {
        const three = await import("three");
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
        try {
          gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
        } catch {
          gl = null;
        }
        if (!gl) {
          setFehler(true);
          return;
        }
        const renderer = new three.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setClearColor(0x000000, 0);
        const scene = new three.Scene();
        const camera = new three.PerspectiveCamera(38, 1, 0.1, 50);
        camera.position.set(0, 0.35, 3.6);
        scene.add(new three.AmbientLight(0xf2efe9, 1.5));
        const keyLight = new three.DirectionalLight(0xf2efe9, 3.2);
        keyLight.position.set(2.5, 3.5, 4);
        scene.add(keyLight);
        const rim = new three.PointLight(new three.Color(farbe), 24, 14);
        rim.position.set(-3, 1.5, 2);
        scene.add(rim);

        const gltf = await new GLTFLoader().loadAsync(GLB_URL);
        if (abgebrochen) return;
        const modell = gltf.scene;
        const box = new three.Box3().setFromObject(modell);
        const size = box.getSize(new three.Vector3());
        const center = box.getCenter(new three.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        modell.position.sub(center);
        modell.scale.setScalar(3 / maxDim);
        // Das Modell liegt flach in der XZ-Ebene: leicht aufrichten, damit die
        // Schlüsselfläche beim Drehen zur Kamera zeigt.
        modell.rotation.x = -0.9;
        const gruppe = new three.Group();
        gruppe.add(modell);
        scene.add(gruppe);

        const resize = () => {
          const rect = canvas.getBoundingClientRect();
          const w = Math.max(1, Math.round(rect.width));
          const h = Math.max(1, Math.round(rect.height));
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        let raf = 0;
        const ruhig = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const started = performance.now();
        const frame = (now: number) => {
          const t = (now - started) / 1000;
          gruppe.rotation.y = ruhig ? -0.4 : -0.5 + t * 1.5;
          renderer.render(scene, camera);
          raf = window.requestAnimationFrame(frame);
        };
        raf = window.requestAnimationFrame(frame);

        dispose = () => {
          window.cancelAnimationFrame(raf);
          observer.disconnect();
          scene.traverse((obj) => {
            const mesh = obj as { geometry?: { dispose: () => void }; material?: { dispose: () => void } };
            mesh.geometry?.dispose?.();
            mesh.material?.dispose?.();
          });
          renderer.dispose();
        };
      } catch {
        if (!abgebrochen) setFehler(true);
      }
    })();
    return () => {
      abgebrochen = true;
      dispose();
    };
  }, [farbe]);

  if (fehler) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={styles.schluessel__svg}
        src="/assets/familieparty/zustand/schluessel-z07.svg"
        alt=""
        width={256}
        height={256}
      />
    );
  }
  return (
    <canvas
      ref={canvasRef}
      className={styles.schluessel__canvas}
      role="img"
      aria-label="Drehender Schlüssel"
    />
  );
}

export function Z07Schluessel({
  variante = "golden",
  menge = 1,
  label,
}: {
  variante?: SchluesselArt;
  menge?: number;
  label?: string;
}) {
  const art = VARIANTE[variante];
  return (
    <section
      className={`${styles.screen} ${styles.schluessel}`}
      style={{ ["--variante-farbe" as string]: art.farbe } as CSSProperties}
      role="status"
      aria-live="polite"
      aria-label={label ?? `${art.titel}: ${menge} ${menge === 1 ? "Schlüssel" : "Schlüssel"} gefunden`}
      data-screen="Z-07"
      data-variante={variante}
    >
      <div className={styles.schluessel__kegel} aria-hidden="true" />
      <div className={styles.schluessel__buehne}>
        <Schluessel3D farbe={art.farbe} />
      </div>
      <div className={styles.schluessel__text}>
        <p className={styles.kicker}>Schlüsselfund</p>
        <h2 className={styles.schluessel__titel}>{art.titel}</h2>
        <p className={styles.schluessel__zahl}>
          +{menge} {menge === 1 ? "Schlüssel" : "Schlüssel"} · zählt fürs Finale
        </p>
      </div>
    </section>
  );
}

export default Z07Schluessel;
