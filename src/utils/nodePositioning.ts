import * as THREE from 'three';
import type { KnowledgeGalaxyDef, KnowledgeNode } from '../types/universe';
import { getNodeVisualRadius } from '../data/nodeTypes';

const GOLDEN_ANGLE = 2.399963229728653;

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export interface NodeLocalPlacement {
  node: KnowledgeNode;
  localPosition: THREE.Vector3;
  visualRadius: number;
}

/**
 * Distributes nodes naturally inside their galaxy using a golden-angle spiral
 * initialization followed by deterministic 3D repulsion relaxation to prevent overlap.
 */
export function computeGalaxyNodePositions(
  nodes: KnowledgeNode[],
  galaxy: KnowledgeGalaxyDef,
): NodeLocalPlacement[] {
  if (nodes.length === 0) return [];

  const minR = galaxy.radius * 0.25;
  const maxR = galaxy.radius * 0.9;
  const verticalSpan =
    galaxy.morphology === 'starburst' || galaxy.morphology === 'elliptical-ring'
      ? 1.5
      : 0.95;

  const placements: NodeLocalPlacement[] = nodes.map((node, index) => {
    const h = hashId(node.id);
    const frac = nodes.length === 1 ? 0.5 : index / Math.max(1, nodes.length - 1);
    // Higher-importance nodes gravitate slightly inward toward prominent spiral bands
    const importanceBias = (5 - node.importance) * 0.04;
    const rNorm = THREE.MathUtils.clamp(0.18 + Math.sqrt(frac) * 0.72 + importanceBias, 0.12, 0.95);
    const r = THREE.MathUtils.lerp(minR, maxR, rNorm);
    const angle = index * GOLDEN_ANGLE + h * 0.7;
    const y = (h - 0.5) * 2 * verticalSpan * (1 - rNorm * 0.35);

    return {
      node,
      localPosition: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
      visualRadius: getNodeVisualRadius(node.importance),
    };
  });

  // Deterministic 3D force-relaxation pass to prevent excessive overlap
  const delta = new THREE.Vector3();
  const iterations = 28;

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < placements.length; i++) {
      for (let j = i + 1; j < placements.length; j++) {
        const a = placements[i];
        const b = placements[j];
        delta.subVectors(b.localPosition, a.localPosition);
        let dist = delta.length();
        const minSpacing = (a.visualRadius + b.visualRadius) * 3.4 + 0.58;

        if (dist < minSpacing) {
          if (dist < 0.0001) {
            delta.set(1, 0.2, 0.5).normalize();
            dist = 0.0001;
          } else {
            delta.divideScalar(dist);
          }
          const push = (minSpacing - dist) * 0.48;
          a.localPosition.addScaledVector(delta, -push);
          b.localPosition.addScaledVector(delta, push);
        }
      }

      // Gently clamp within galactic core clearance & outer boundary
      const p = placements[i].localPosition;
      const radialLen = Math.hypot(p.x, p.z);
      if (radialLen < minR) {
        const scale = minR / Math.max(radialLen, 0.001);
        p.x *= scale;
        p.z *= scale;
      } else if (radialLen > maxR) {
        const scale = maxR / radialLen;
        p.x *= scale;
        p.z *= scale;
      }
      p.y = THREE.MathUtils.clamp(p.y, -verticalSpan, verticalSpan);
    }
  }

  return placements;
}

/**
 * Converts a node's local galaxy coordinates into world-space coordinates.
 */
export function localToWorldNodePosition(
  localPos: THREE.Vector3,
  galaxy: KnowledgeGalaxyDef,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const euler = new THREE.Euler(...galaxy.tilt, 'XYZ');
  target.copy(localPos).applyEuler(euler);
  target.x += galaxy.position[0];
  target.y += galaxy.position[1];
  target.z += galaxy.position[2];
  return target;
}
