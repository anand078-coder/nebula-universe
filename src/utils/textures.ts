import * as THREE from 'three';

/**
 * Generates a soft astronomical radial falloff texture for galactic core glow sprites.
 */
export function createRadialGlowTexture(
  innerHex = '#fff8e6',
  midHex = '#93c5fd',
  outerHex = '#3b6ccc',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const inner = new THREE.Color(innerHex);
    const mid = new THREE.Color(midHex);
    const outer = new THREE.Color(outerHex);

    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, `rgba(${Math.round(inner.r * 255)}, ${Math.round(inner.g * 255)}, ${Math.round(inner.b * 255)}, 1.0)`);
    grad.addColorStop(0.18, `rgba(${Math.round(inner.r * 255)}, ${Math.round(inner.g * 255)}, ${Math.round(inner.b * 255)}, 0.72)`);
    grad.addColorStop(0.42, `rgba(${Math.round(mid.r * 255)}, ${Math.round(mid.g * 255)}, ${Math.round(mid.b * 255)}, 0.25)`);
    grad.addColorStop(0.72, `rgba(${Math.round(outer.r * 255)}, ${Math.round(outer.g * 255)}, ${Math.round(outer.b * 255)}, 0.06)`);
    grad.addColorStop(1.0, 'rgba(2, 4, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
