import { memo, useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { GalaxyCategoryId, KnowledgeGalaxyDef } from '../../types/universe';

interface CosmicFilamentsProps {
  galaxies: KnowledgeGalaxyDef[];
  visible: boolean;
  activeGalaxyId: GalaxyCategoryId | null;
  hoveredGalaxyId: GalaxyCategoryId | null;
}

function buildCurvedBridge(
  start: [number, number, number],
  end: [number, number, number],
  arcLift: number,
): [number, number, number][] {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y += arcLift;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return curve.getPoints(36).map((p) => [p.x, p.y, p.z]);
}

export const CosmicFilaments = memo(function CosmicFilaments({
  galaxies,
  visible,
  activeGalaxyId,
  hoveredGalaxyId,
}: CosmicFilamentsProps) {
  const filaments = useMemo(() => {
    const links: {
      id: string;
      points: [number, number, number][];
      galaxyIds: string[];
      color: string;
    }[] = [];

    galaxies.forEach((g, idx) => {
      links.push({
        id: `origin-${g.id}`,
        points: buildCurvedBridge([0, 0, 0], g.position, idx % 2 === 0 ? 2.6 : -2.2),
        galaxyIds: [g.id],
        color: g.palette.rim,
      });
    });

    for (let i = 0; i < galaxies.length; i++) {
      const a = galaxies[i];
      const b = galaxies[(i + 1) % galaxies.length];
      links.push({
        id: `bridge-${a.id}-${b.id}`,
        points: buildCurvedBridge(a.position, b.position, i % 2 === 0 ? 3.2 : -2.8),
        galaxyIds: [a.id, b.id],
        color: '#475569',
      });
    }

    return links;
  }, [galaxies]);

  if (!visible) return null;

  return (
    <group>
      {filaments.map((f) => {
        const isHighlighted =
          (hoveredGalaxyId && f.galaxyIds.includes(hoveredGalaxyId)) ||
          (activeGalaxyId && f.galaxyIds.includes(activeGalaxyId));

        return (
          <Line
            key={f.id}
            points={f.points}
            color={isHighlighted ? f.color : '#475569'}
            lineWidth={isHighlighted ? 1.25 : 0.8}
            transparent
            opacity={
              activeGalaxyId
                ? isHighlighted
                  ? 0.22
                  : 0.05
                : isHighlighted
                  ? 0.42
                  : 0.18
            }
          />
        );
      })}
    </group>
  );
});
