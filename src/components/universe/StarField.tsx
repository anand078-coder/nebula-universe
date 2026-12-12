import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityPreset } from '../../types/universe';
import {
  starfieldFragmentShader,
  starfieldVertexShader,
} from '../../shaders/galaxyShaders';
import { createSeededRandom } from '../../utils/seededRandom';

interface StarFieldProps {
  quality: QualityPreset;
  motionEnabled: boolean;
}

const STAR_COUNTS: Record<QualityPreset, number> = {
  low: 3600,
  balanced: 6800,
  high: 10500,
};

interface DistantGalaxyDef {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  opacity: number;
}

const DISTANT_GALAXIES: DistantGalaxyDef[] = [
  { position: [-95, 38, -125], rotation: [0.6, 0.3, 0.4], scale: [13, 5.5, 1], color: '#9ab9ff', opacity: 0.24 },
  { position: [115, -24, -108], rotation: [-0.4, 0.8, 0.9], scale: [10, 4.2, 1], color: '#ffd9b0', opacity: 0.2 },
  { position: [-68, -56, 118], rotation: [0.9, -0.4, 0.2], scale: [15, 6.0, 1], color: '#7fa8f8', opacity: 0.22 },
  { position: [88, 64, 98], rotation: [0.3, 0.5, -0.7], scale: [11, 4.8, 1], color: '#d4b8ff', opacity: 0.18 },
  { position: [-140, 12, 42], rotation: [0.2, 1.1, 0.3], scale: [14, 5.0, 1], color: '#b4d0ff', opacity: 0.19 },
  { position: [34, -85, -135], rotation: [-0.7, 0.2, 0.6], scale: [12, 4.5, 1], color: '#f3cfa4', opacity: 0.18 },
];

function createDistantGalaxyTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 250, 240, 0.95)');
    grad.addColorStop(0.18, 'rgba(200, 220, 255, 0.48)');
    grad.addColorStop(0.45, 'rgba(130, 165, 235, 0.15)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle spiral wisps
    ctx.strokeStyle = 'rgba(205, 224, 255, 0.16)';
    ctx.lineWidth = 4;
    for (let arm = 0; arm < 2; arm++) {
      ctx.beginPath();
      for (let t = 0; t < 36; t++) {
        const a = arm * Math.PI + t * 0.19;
        const r = t * 2.7;
        const x = cx + Math.cos(a) * r;
        const y = cx + Math.sin(a) * r;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const SHARED_GALAXY_PLANE = new THREE.PlaneGeometry(1, 1);

export const StarField = memo(function StarField({ quality, motionEnabled }: StarFieldProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const groupRef = useRef<THREE.Group>(null);
  const { gl } = useThree();

  const starCount = STAR_COUNTS[quality];

  const { geometry, distantTex } = useMemo(() => {
    const rand = createSeededRandom(91823);
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const scales = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const alphas = new Float32Array(starCount);

    // Harvard spectral star colors (astronomically grounded, subtle)
    const palette = [
      new THREE.Color('#bfd8ff'), // O/B blue-white
      new THREE.Color('#e6efff'), // A white-blue
      new THREE.Color('#f8fafc'), // F pure white
      new THREE.Color('#fff2d6'), // G solar warm
      new THREE.Color('#ffd9b3'), // K pale amber
    ];

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      // Multi-shell radial distribution for authentic parallax depth
      const radius = 52 + Math.pow(rand(), 0.72) * 195;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);

      positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = radius * Math.cos(phi);
      positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      const pick = rand();
      const color =
        pick < 0.24
          ? palette[0]
          : pick < 0.55
            ? palette[1]
            : pick < 0.78
              ? palette[2]
              : pick < 0.92
                ? palette[3]
                : palette[4];

      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;

      const magnitude = Math.pow(rand(), 3.2);
      scales[i] = 0.45 + magnitude * 2.1;
      alphas[i] = 0.28 + magnitude * 0.65;
      phases[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    return {
      geometry: geo,
      distantTex: createDistantGalaxyTexture(),
    };
  }, [starCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      distantTex.dispose();
    };
  }, [geometry, distantTex]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uMotion: { value: motionEnabled ? 1 : 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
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
    if (groupRef.current && motionEnabled) {
      groupRef.current.rotation.y += dt * 0.0018;
    }
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={materialRef}
          vertexShader={starfieldVertexShader}
          fragmentShader={starfieldFragmentShader}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Distant deep-field galaxies */}
      {DISTANT_GALAXIES.map((g, idx) => (
        <mesh
          key={idx}
          position={g.position}
          rotation={g.rotation}
          scale={g.scale}
          geometry={SHARED_GALAXY_PLANE}
        >
          <meshBasicMaterial
            map={distantTex}
            color={g.color}
            transparent
            opacity={g.opacity}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
});
