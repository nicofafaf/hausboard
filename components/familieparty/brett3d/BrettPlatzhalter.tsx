/**
 * Ruhiger Platzhalter, während das 3D-Brett (BrettLive, drei/three) als
 * eigenes Paket nachgeladen wird. Er nutzt dieselbe Hülle wie das geladene
 * Brett (.fp-live: dunkel #0b0d10, feste Mindesthöhe, dieselbe Zelle im
 * Raster) und bekommt nur eine Messingkante. Kein Text, kein Spinner, keine
 * Animation – der Bildschirm bleibt ruhig und springt nicht.
 */
export default function BrettPlatzhalter() {
  return <div className="fp-live fp-live--laedt" data-laedt="brett" aria-hidden="true" />;
}
