import * as THREE from 'three';
import type { GalaxyPalette, KnowledgeGalaxyDef } from '../types/universe';

export interface GalaxyPalettePreset {
  id: string;
  label: string;
  palette: GalaxyPalette;
}

export const GALAXY_PALETTE_PRESETS: GalaxyPalettePreset[] = [
  {
    id: 'cobalt',
    label: 'Sapphire',
    palette: {
      core: '#fff5dc',
      inner: '#7dd3fc',
      outer: '#2563eb',
      accent: '#93c5fd',
      rim: '#60a5fa',
    },
  },
  {
    id: 'cyan',
    label: 'Glacial Cyan',
    palette: {
      core: '#f0fdff',
      inner: '#67e8f9',
      outer: '#0284c7',
      accent: '#38bdf8',
      rim: '#22d3ee',
    },
  },
  {
    id: 'amethyst',
    label: 'Amethyst Rose',
    palette: {
      core: '#fff1e6',
      inner: '#f9a8d4',
      outer: '#8b5cf6',
      accent: '#f472b6',
      rim: '#c084fc',
    },
  },
  {
    id: 'amber',
    label: 'Solar Amber',
    palette: {
      core: '#fffbeb',
      inner: '#fcd34d',
      outer: '#b45309',
      accent: '#fbbf24',
      rim: '#f59e0b',
    },
  },
  {
    id: 'emerald',
    label: 'Deep Teal',
    palette: {
      core: '#fefce8',
      inner: '#5eead4',
      outer: '#0f766e',
      accent: '#2dd4bf',
      rim: '#14b8a6',
    },
  },
  {
    id: 'silver',
    label: 'Astral Indigo',
    palette: {
      core: '#f8fafc',
      inner: '#c4b5fd',
      outer: '#4f46e5',
      accent: '#a5b4fc',
      rim: '#818cf8',
    },
  },
];

/**
 * Finds a clear 3D coordinate for a newly created galaxy without overlapping existing galaxies.
 */
export function findAvailableGalaxyPosition(
  existing: KnowledgeGalaxyDef[],
): [number, number, number] {
  const newRadius = 6.5;
  const candidateRings = [34, 42, 50];
  const candidateElevations = [11, -9, 15, -13, 4];

  let bestPos: [number, number, number] = [34, 10, 14];
  let bestMinClearance = -Infinity;

  for (const ringR of candidateRings) {
    for (let step = 0; step < 18; step++) {
      const angle = (step / 18) * Math.PI * 2 + ringR * 0.13;
      const y = candidateElevations[step % candidateElevations.length];
      const x = Number((Math.cos(angle) * ringR).toFixed(1));
      const z = Number((Math.sin(angle) * ringR).toFixed(1));
      const cand = new THREE.Vector3(x, y, z);

      let minClearance = Infinity;
      for (const g of existing) {
        const dist = cand.distanceTo(new THREE.Vector3(...g.position));
        const clearance = dist - (g.radius + newRadius);
        if (clearance < minClearance) minClearance = clearance;
      }

      if (minClearance > bestMinClearance) {
        bestMinClearance = minClearance;
        bestPos = [x, y, z];
      }

      if (minClearance >= 8.5) {
        return bestPos;
      }
    }
  }

  return bestPos;
}
