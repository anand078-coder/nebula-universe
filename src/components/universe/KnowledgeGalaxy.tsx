import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type {
  CoreStructure,
  GalaxyCategoryId,
  GalaxyMorphology,
  KnowledgeGalaxyDef,
  KnowledgeNode,
  QualityPreset,
  RelationshipType,
} from '../../types/universe';
import {
  galaxyParticleFragmentShader,
  galaxyParticleVertexShader,
} from '../../shaders/galaxyShaders';
import { createSeededRandom, gaussianRandom } from '../../utils/seededRandom';
import { createRadialGlowTexture } from '../../utils/textures';
import { computeGalaxyNodePositions } from '../../utils/nodePositioning';
import { type ActiveNodeCallout, KnowledgeNodeMesh } from './KnowledgeNodeMesh';

interface KnowledgeGalaxyProps {
  galaxy: KnowledgeGalaxyDef;
  nodes: KnowledgeNode[];
  filteredNodeIds: Set<string> | null;
  aiHighlightedNodeIds: Set<string>;
  connectedRelationshipMap: Map<string, RelationshipType>;
  quality: QualityPreset;
  motionEnabled: boolean;
  showOrbits: boolean;
  isActive: boolean;
  isDimmed: boolean;
  selectedNodeId: string | null;
  onHoverChange: (galaxyId: GalaxyCategoryId | null) => void;
  onEnterGalaxy: (galaxyId: GalaxyCategoryId) => void;
  onSelectNode: (node: KnowledgeNode) => void;
  hoveredNodeCalloutRef: React.MutableRefObject<ActiveNodeCallout | null>;
}

const QUALITY_MULTIPLIER: Record<QualityPreset, number> = {
  low: 0.55,
  balanced: 1.0,
  high: 1.45,
};

function hashStringToSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateMorphologyParticle(
  morphology: GalaxyMorphology,
  index: number,
  maxRadius: number,
  rand: () => number,
): { x: number; y: number; z: number; rNorm: number; scaleBoost: number; alphaBoost: number } {
  const role = rand();

  if (morphology === 'grand-spiral') {
    if (role < 0.22) {
      const r = Math.pow(rand(), 2.0) * maxRadius * 0.22;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      return {
        x: r * Math.sin(ph) * Math.cos(th),
        y: r * Math.cos(ph) * 0.45,
        z: r * Math.sin(ph) * Math.sin(th),
        rNorm: r / maxRadius,
        scaleBoost: 1.25,
        alphaBoost: 1.25,
      };
    }
    const arm = index % 2;
    const t = Math.pow(rand(), 0.78);
    const radius = 0.65 + t * (maxRadius * 0.92 - 0.65);
    const rNorm = radius / maxRadius;
    const angle = arm * Math.PI + Math.log(1 + radius * 1.05) * 2.55;
    const spread = (0.18 + rNorm * 0.65) * gaussianRandom(rand);
    const perp = angle + Math.PI * 0.5;
    return {
      x: Math.cos(angle) * radius + Math.cos(perp) * spread,
      y: (0.28 * Math.exp(-rNorm * 2.0) + 0.06) * gaussianRandom(rand),
      z: Math.sin(angle) * radius + Math.sin(perp) * spread,
      rNorm,
      scaleBoost: 1.0,
      alphaBoost: 1.0,
    };
  }

  if (morphology === 'barred-spiral') {
    if (role < 0.26) {
      const barPos = (rand() * 2 - 1) * maxRadius * 0.34;
      const barWidth = gaussianRandom(rand) * 0.42;
      const barHeight = gaussianRandom(rand) * 0.22;
      return {
        x: barPos,
        y: barHeight,
        z: barWidth,
        rNorm: Math.abs(barPos) / maxRadius,
        scaleBoost: 1.15,
        alphaBoost: 1.2,
      };
    }
    if (role > 0.85) {
      const th = rand() * Math.PI * 2;
      const r = maxRadius * (0.84 + gaussianRandom(rand) * 0.04);
      return {
        x: Math.cos(th) * r,
        y: gaussianRandom(rand) * 0.08,
        z: Math.sin(th) * r,
        rNorm: 0.88,
        scaleBoost: 0.85,
        alphaBoost: 0.9,
      };
    }
    const arm = index % 2;
    const t = Math.pow(rand(), 0.75);
    const radius = maxRadius * 0.28 + t * (maxRadius * 0.62);
    const rNorm = radius / maxRadius;
    const angle = arm * Math.PI + (rNorm - 0.25) * 3.1;
    const spread = (0.16 + rNorm * 0.5) * gaussianRandom(rand);
    const perp = angle + Math.PI * 0.5;
    return {
      x: Math.cos(angle) * radius + Math.cos(perp) * spread,
      y: 0.14 * gaussianRandom(rand),
      z: Math.sin(angle) * radius + Math.sin(perp) * spread,
      rNorm,
      scaleBoost: 0.95,
      alphaBoost: 1.05,
    };
  }

  if (morphology === 'starburst') {
    const arm = index % 3;
    const t = Math.pow(rand(), 0.68);
    const radius = 0.4 + t * (maxRadius * 0.95 - 0.4);
    const rNorm = radius / maxRadius;
    const angle =
      (arm * Math.PI * 2) / 3 +
      Math.log(1 + radius * 0.9) * 2.1 +
      Math.sin(rNorm * 5.0) * 0.25;
    const spread = (0.35 + rNorm * 0.95) * gaussianRandom(rand);
    const perp = angle + Math.PI * 0.5;
    return {
      x: Math.cos(angle) * radius + Math.cos(perp) * spread,
      y: (0.45 + rNorm * 0.4) * gaussianRandom(rand),
      z: Math.sin(angle) * radius + Math.sin(perp) * spread,
      rNorm,
      scaleBoost: 1.15,
      alphaBoost: 1.05,
    };
  }

  if (morphology === 'lenticular') {
    if (role < 0.35) {
      const r = Math.pow(rand(), 1.8) * maxRadius * 0.36;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      return {
        x: r * Math.sin(ph) * Math.cos(th),
        y: r * Math.cos(ph) * 0.34,
        z: r * Math.sin(ph) * Math.sin(th),
        rNorm: r / maxRadius,
        scaleBoost: 1.1,
        alphaBoost: 1.15,
      };
    }
    const r = maxRadius * (0.22 + Math.pow(rand(), 0.72) * 0.72);
    const th = rand() * Math.PI * 2;
    const rNorm = r / maxRadius;
    return {
      x: Math.cos(th) * r,
      y: (0.18 * (1 - rNorm * 0.6) + 0.05) * gaussianRandom(rand),
      z: Math.sin(th) * r,
      rNorm,
      scaleBoost: 0.9,
      alphaBoost: 0.85,
    };
  }

  if (morphology === 'elliptical-ring') {
    if (role < 0.62) {
      const r = Math.pow(rand(), 1.9) * maxRadius * 0.56;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      return {
        x: r * Math.sin(ph) * Math.cos(th),
        y: r * Math.cos(ph) * 0.55,
        z: r * Math.sin(ph) * Math.sin(th),
        rNorm: r / maxRadius,
        scaleBoost: 1.05,
        alphaBoost: 1.0,
      };
    }
    const th = rand() * Math.PI * 2;
    const r = maxRadius * (0.78 + gaussianRandom(rand) * 0.08);
    return {
      x: Math.cos(th) * r,
      y: gaussianRandom(rand) * 0.1,
      z: Math.sin(th) * r,
      rNorm: Math.min(1, r / maxRadius),
      scaleBoost: 0.95,
      alphaBoost: 1.1,
    };
  }

  if (role < 0.3) {
    const r = Math.pow(rand(), 1.6) * maxRadius * 0.42;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    return {
      x: r * Math.sin(ph) * Math.cos(th),
      y: r * Math.cos(ph) * 0.68,
      z: r * Math.sin(ph) * Math.sin(th),
      rNorm: r / maxRadius,
      scaleBoost: 1.15,
      alphaBoost: 1.15,
    };
  }
  const arm = index % 4;
  const t = Math.pow(rand(), 0.72);
  const radius = 0.45 + t * (maxRadius * 0.88 - 0.45);
  const rNorm = radius / maxRadius;
  const angle = (arm * Math.PI) / 2 + radius * 0.62;
  const spread = (0.22 + rNorm * 0.58) * gaussianRandom(rand);
  const perp = angle + Math.PI * 0.5;
  return {
    x: Math.cos(angle) * radius + Math.cos(perp) * spread,
    y: 0.32 * gaussianRandom(rand),
    z: Math.sin(angle) * radius + Math.sin(perp) * spread,
    rNorm,
    scaleBoost: 1.0,
    alphaBoost: 0.95,
  };
}

function GalaxyCoreStructure({
  structure,
  palette,
  motionEnabled,
  highlighted,
}: {
  structure: CoreStructure;
  palette: KnowledgeGalaxyDef['palette'];
  motionEnabled: boolean;
  highlighted: boolean;
}) {
  const coreRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!coreRef.current || !motionEnabled) return;
    coreRef.current.rotation.y += dt * 0.32;
    if (structure === 'crystalline-gyro' || structure === 'binary-astrolabe') {
      coreRef.current.rotation.z += dt * 0.14;
    }
  });

  const emissiveBoost = highlighted ? 1.55 : 1.15;

  if (structure === 'binary-astrolabe') {
    return (
      <group ref={coreRef}>
        <mesh>
          <sphereGeometry args={[0.38, 24, 24]} />
          <meshBasicMaterial color={palette.core} />
        </mesh>
        <mesh rotation={[Math.PI / 3, 0.2, 0]}>
          <torusGeometry args={[0.88, 0.025, 12, 64]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={0.78} />
        </mesh>
        <mesh rotation={[-Math.PI / 3, -0.35, 0.4]}>
          <torusGeometry args={[1.18, 0.018, 12, 64]} />
          <meshBasicMaterial color={palette.inner} transparent opacity={0.48} />
        </mesh>
      </group>
    );
  }

  if (structure === 'crystalline-gyro') {
    return (
      <group ref={coreRef}>
        <mesh>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            color={palette.core}
            emissive={palette.accent}
            emissiveIntensity={emissiveBoost}
            roughness={0.2}
            metalness={0.6}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.022, 10, 64]} />
          <meshBasicMaterial color={palette.inner} transparent opacity={0.7} />
        </mesh>
        <mesh rotation={[0, Math.PI / 4, Math.PI / 2]}>
          <torusGeometry args={[1.15, 0.018, 10, 64]} />
          <meshBasicMaterial color={palette.rim} transparent opacity={0.45} />
        </mesh>
      </group>
    );
  }

  if (structure === 'twin-protostar') {
    return (
      <group ref={coreRef}>
        <mesh position={[0.42, 0.06, 0]}>
          <sphereGeometry args={[0.28, 20, 20]} />
          <meshBasicMaterial color={palette.core} />
        </mesh>
        <mesh position={[-0.42, -0.06, 0]}>
          <sphereGeometry args={[0.24, 20, 20]} />
          <meshBasicMaterial color={palette.accent} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0.2, 0]}>
          <torusGeometry args={[0.82, 0.016, 10, 56]} />
          <meshBasicMaterial color={palette.inner} transparent opacity={0.4} />
        </mesh>
      </group>
    );
  }

  if (structure === 'accretion-beacon') {
    return (
      <group ref={coreRef}>
        <mesh>
          <sphereGeometry args={[0.34, 24, 24]} />
          <meshBasicMaterial color="#05060b" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.07, 14, 64]} />
          <meshBasicMaterial color={palette.inner} transparent opacity={0.85} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.02, 0.12, 2.8, 12, 1, true]} />
          <meshBasicMaterial
            color={palette.accent}
            transparent
            opacity={0.28}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    );
  }

  if (structure === 'concentric-halo') {
    return (
      <group ref={coreRef}>
        <mesh>
          <sphereGeometry args={[0.34, 24, 24]} />
          <meshBasicMaterial color={palette.core} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.65, 24, 24]} />
          <meshBasicMaterial
            color={palette.inner}
            transparent
            opacity={0.2}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.05, 0.015, 10, 64]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={0.52} />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={coreRef}>
      <mesh>
        <sphereGeometry args={[0.36, 24, 24]} />
        <meshBasicMaterial color={palette.core} />
      </mesh>
      <mesh rotation={[Math.PI / 2.4, 0.15, 0]}>
        <torusGeometry args={[0.76, 0.02, 10, 56]} />
        <meshBasicMaterial color={palette.inner} transparent opacity={0.58} />
      </mesh>
    </group>
  );
}

export const KnowledgeGalaxy = memo(function KnowledgeGalaxy({
  galaxy,
  nodes,
  filteredNodeIds,
  aiHighlightedNodeIds,
  connectedRelationshipMap,
  quality,
  motionEnabled,
  showOrbits,
  isActive,
  isDimmed,
  selectedNodeId,
  onHoverChange,
  onEnterGalaxy,
  onSelectNode,
  hoveredNodeCalloutRef,
}: KnowledgeGalaxyProps) {
  const spinGroupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const { gl } = useThree();

  const particleCount = Math.round(galaxy.baseParticleCount * QUALITY_MULTIPLIER[quality]);
  const seed = useMemo(() => hashStringToSeed(galaxy.id), [galaxy.id]);

  const { geometry, coreGlowTex, boundaryPoints } = useMemo(() => {
    const rand = createSeededRandom(seed);
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    const alphas = new Float32Array(particleCount);
    const twinkleOffsets = new Float32Array(particleCount);
    const radiusNorms = new Float32Array(particleCount);

    const coreCol = new THREE.Color(galaxy.palette.core);
    const innerCol = new THREE.Color(galaxy.palette.inner);
    const outerCol = new THREE.Color(galaxy.palette.outer);
    const accentCol = new THREE.Color(galaxy.palette.accent);
    const temp = new THREE.Color();

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const p = generateMorphologyParticle(galaxy.morphology, i, galaxy.radius, rand);
      positions[i3] = p.x;
      positions[i3 + 1] = p.y;
      positions[i3 + 2] = p.z;

      if (p.rNorm < 0.24) {
        temp.copy(coreCol).lerp(innerCol, p.rNorm / 0.24);
      } else {
        temp.copy(innerCol).lerp(outerCol, Math.min(1, (p.rNorm - 0.24) / 0.76));
      }
      if (rand() < 0.12) {
        temp.lerp(accentCol, 0.55);
      }

      colors[i3] = temp.r;
      colors[i3 + 1] = temp.g;
      colors[i3 + 2] = temp.b;

      scales[i] = (0.55 + Math.pow(rand(), 1.8) * 1.45) * p.scaleBoost;
      alphas[i] = (0.36 + rand() * 0.48) * p.alphaBoost * (1.0 - p.rNorm * 0.22);
      twinkleOffsets[i] = rand() * Math.PI * 2;
      radiusNorms[i] = p.rNorm;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aTwinkleOffset', new THREE.BufferAttribute(twinkleOffsets, 1));
    geo.setAttribute('aRadiusNorm', new THREE.BufferAttribute(radiusNorms, 1));
    geo.computeBoundingSphere();
    if (geo.boundingSphere) {
      geo.boundingSphere.radius += 1.5;
    }

    const bPts: [number, number, number][] = [];
    const boundaryR = galaxy.radius * 1.03;
    const segs = 96;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      bPts.push([Math.cos(a) * boundaryR, 0, Math.sin(a) * boundaryR]);
    }

    return {
      geometry: geo,
      coreGlowTex: createRadialGlowTexture(
        galaxy.palette.core,
        galaxy.palette.inner,
        galaxy.palette.outer,
      ),
      boundaryPoints: bPts,
    };
  }, [galaxy, particleCount, seed]);

  const nodePlacements = useMemo(
    () => computeGalaxyNodePositions(nodes, galaxy),
    [nodes, galaxy],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      coreGlowTex.dispose();
    };
  }, [geometry, coreGlowTex]);

  useEffect(() => {
    if (!isActive && hovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [isActive, hovered]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uMotion: { value: motionEnabled ? 1 : 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [galaxy.id],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (materialRef.current) {
      if (motionEnabled) {
        materialRef.current.uniforms.uTime.value += dt;
      }
      const targetMotion = motionEnabled ? 1 : 0;
      if (Math.abs(materialRef.current.uniforms.uMotion.value - targetMotion) > 0.002) {
        materialRef.current.uniforms.uMotion.value = THREE.MathUtils.lerp(
          materialRef.current.uniforms.uMotion.value,
          targetMotion,
          0.08,
        );
      } else {
        materialRef.current.uniforms.uMotion.value = targetMotion;
      }
    }
    if (spinGroupRef.current && motionEnabled) {
      spinGroupRef.current.rotation.y += dt * galaxy.rotationSpeed;
    }
  });

  const handleHoverNode = useCallback(
    (callout: ActiveNodeCallout | null) => {
      hoveredNodeCalloutRef.current = callout;
    },
    [hoveredNodeCalloutRef],
  );

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (isActive) return;
    e.stopPropagation();
    setHovered(true);
    onHoverChange(galaxy.id);
  };

  const handlePointerOut = () => {
    if (hovered) {
      setHovered(false);
      onHoverChange(null);
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isActive) return;
    e.stopPropagation();
    setHovered(false);
    onHoverChange(null);
    onEnterGalaxy(galaxy.id);
  };

  const boundaryOpacity = hovered
    ? 0.68
    : isActive
      ? 0.24
      : isDimmed
        ? 0.06
        : showOrbits
          ? 0.2
          : 0.1;

  return (
    <group position={galaxy.position} rotation={galaxy.tilt}>
      <group ref={spinGroupRef}>
        <points geometry={geometry}>
          <shaderMaterial
            ref={materialRef}
            vertexShader={galaxyParticleVertexShader}
            fragmentShader={galaxyParticleFragmentShader}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        <GalaxyCoreStructure
          structure={galaxy.coreStructure}
          palette={galaxy.palette}
          motionEnabled={motionEnabled}
          highlighted={hovered || isActive}
        />

        <sprite scale={[galaxy.radius * 0.72, galaxy.radius * 0.72, 1]}>
          <spriteMaterial
            map={coreGlowTex}
            transparent
            opacity={hovered ? 0.78 : isActive ? 0.68 : isDimmed ? 0.24 : 0.54}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>

      {nodePlacements.map((placement) => (
        <KnowledgeNodeMesh
          key={placement.node.id}
          node={placement.node}
          localPosition={placement.localPosition}
          isActiveGalaxy={isActive}
          hasSelectedNode={selectedNodeId !== null}
          isSelected={selectedNodeId === placement.node.id}
          isAiHighlighted={aiHighlightedNodeIds.has(placement.node.id)}
          connectedRelationship={connectedRelationshipMap.get(placement.node.id) ?? null}
          isFilterMatch={!filteredNodeIds || filteredNodeIds.has(placement.node.id)}
          motionEnabled={motionEnabled}
          onSelectNode={onSelectNode}
          onHoverNode={handleHoverNode}
        />
      ))}

      <Line
        points={boundaryPoints}
        color={hovered || isActive ? galaxy.palette.accent : galaxy.palette.rim}
        lineWidth={hovered ? 1.5 : 0.9}
        transparent
        opacity={boundaryOpacity}
      />

      {!isActive && (
        <mesh
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        >
          <sphereGeometry args={[galaxy.radius * 0.92, 18, 18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
});
