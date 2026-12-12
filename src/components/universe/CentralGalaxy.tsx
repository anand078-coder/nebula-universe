import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityPreset } from '../../types/universe';
import {
  galaxyParticleFragmentShader,
  galaxyParticleVertexShader,
} from '../../shaders/galaxyShaders';
import { createSeededRandom, gaussianRandom } from '../../utils/seededRandom';
import { createRadialGlowTexture } from '../../utils/textures';

interface CentralGalaxyProps {
  quality: QualityPreset;
  motionEnabled: boolean;
  dimmed?: boolean;
}

export const CENTRAL_GALAXY_COUNTS: Record<QualityPreset, number> = {
  low: 4500,
  balanced: 8500,
  high: 13500,
};

export const CentralGalaxy = memo(function CentralGalaxy({
  quality,
  motionEnabled,
  dimmed = false,
}: CentralGalaxyProps) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const { gl } = useThree();

  const particleCount = CENTRAL_GALAXY_COUNTS[quality];
  const galaxyRadius = 9.2;

  const { geometry, coreGlowTexture } = useMemo(() => {
    const rand = createSeededRandom(42079);
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    const alphas = new Float32Array(particleCount);
    const twinkleOffsets = new Float32Array(particleCount);
    const radiusNorms = new Float32Array(particleCount);

    const coreWarm = new THREE.Color('#fff4db');
    const bulgeGold = new THREE.Color('#f5c97b');
    const armInnerBlue = new THREE.Color('#8ec5fc');
    const armOuterIndigo = new THREE.Color('#4776d6');
    const knotRose = new THREE.Color('#cfa0d8');
    const tempColor = new THREE.Color();

    const arms = 4;
    const spinFactor = 0.65;

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const role = rand();

      let x = 0;
      let y = 0;
      let z = 0;
      let rNorm = 0;

      if (role < 0.24) {
        const r = Math.pow(rand(), 2.1) * 1.95;
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.cos(phi) * 0.42;
        z = r * Math.sin(phi) * Math.sin(theta);
        rNorm = r / galaxyRadius;

        tempColor.copy(coreWarm).lerp(bulgeGold, Math.min(1, r / 1.7));
        scales[i] = 0.95 + rand() * 1.35;
        alphas[i] = 0.52 + rand() * 0.36;
      } else if (role < 0.86) {
        const armIndex = i % arms;
        const baseAngle = (armIndex / arms) * Math.PI * 2;
        const t = Math.pow(rand(), 0.78);
        const radius = 0.85 + t * (galaxyRadius - 0.85);
        rNorm = radius / galaxyRadius;

        const spiralAngle =
          baseAngle + Math.log(1 + radius * 0.72) * 2.3 + radius * spinFactor * 0.18;
        const spread = (0.2 + rNorm * 0.88) * gaussianRandom(rand);
        const perpAngle = spiralAngle + Math.PI * 0.5;
        const thickness = (0.34 * Math.exp(-rNorm * 2.2) + 0.06) * gaussianRandom(rand);

        x = Math.cos(spiralAngle) * radius + Math.cos(perpAngle) * spread;
        z = Math.sin(spiralAngle) * radius + Math.sin(perpAngle) * spread;
        y = thickness;

        if (rNorm < 0.28) {
          tempColor.copy(bulgeGold).lerp(armInnerBlue, rNorm / 0.28);
        } else {
          tempColor.copy(armInnerBlue).lerp(armOuterIndigo, (rNorm - 0.28) / 0.72);
        }

        if (rand() < 0.08 && rNorm > 0.2 && rNorm < 0.85) {
          tempColor.lerp(knotRose, 0.5);
          scales[i] = 1.2 + rand() * 1.3;
          alphas[i] = 0.42 + rand() * 0.32;
        } else {
          scales[i] = 0.5 + Math.pow(rand(), 2.0) * 1.45;
          alphas[i] = (0.32 + rand() * 0.46) * (1.0 - rNorm * 0.28);
        }
      } else {
        const radius = 1.4 + Math.pow(rand(), 0.65) * (galaxyRadius * 1.14);
        rNorm = Math.min(1.0, radius / galaxyRadius);
        const angle = rand() * Math.PI * 2;
        const haloSpread = (0.24 + rNorm * 0.65) * gaussianRandom(rand);

        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
        y = haloSpread;

        tempColor.copy(armInnerBlue).lerp(armOuterIndigo, 0.45 + rand() * 0.5);
        scales[i] = 0.4 + rand() * 0.85;
        alphas[i] = 0.12 + rand() * 0.22;
      }

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      colors[i3] = tempColor.r;
      colors[i3 + 1] = tempColor.g;
      colors[i3 + 2] = tempColor.b;

      twinkleOffsets[i] = rand() * Math.PI * 2;
      radiusNorms[i] = rNorm;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aTwinkleOffset', new THREE.BufferAttribute(twinkleOffsets, 1));
    geo.setAttribute('aRadiusNorm', new THREE.BufferAttribute(radiusNorms, 1));

    return {
      geometry: geo,
      coreGlowTexture: createRadialGlowTexture('#fff8e6', '#93c5fd', '#3b6ccc'),
    };
  }, [particleCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      coreGlowTexture.dispose();
    };
  }, [geometry, coreGlowTexture]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uMotion: { value: motionEnabled ? 1 : 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);
    }
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motionFactor = motionEnabled ? 1 : 0;

    if (materialRef.current) {
      if (Math.abs(materialRef.current.uniforms.uMotion.value - motionFactor) > 0.002) {
        materialRef.current.uniforms.uMotion.value = THREE.MathUtils.lerp(
          materialRef.current.uniforms.uMotion.value,
          motionFactor,
          0.08,
        );
      } else {
        materialRef.current.uniforms.uMotion.value = motionFactor;
      }
      if (motionEnabled) {
        materialRef.current.uniforms.uTime.value += dt;
      }
    }

    if (groupRef.current && motionEnabled) {
      groupRef.current.rotation.y += dt * 0.014;
    }
  });

  return (
    <group ref={groupRef} rotation={[0.14, 0, -0.09]}>
      <points geometry={geometry} frustumCulled={false}>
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

      {/* Luminous galactic origin core glow */}
      <sprite scale={[6.8, 6.8, 1]}>
        <spriteMaterial
          map={coreGlowTexture}
          transparent
          opacity={dimmed ? 0.42 : 0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite scale={[14.5, 9.0, 1]}>
        <spriteMaterial
          map={coreGlowTexture}
          color="#6fa8ff"
          transparent
          opacity={dimmed ? 0.14 : 0.24}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <pointLight color="#fde8c8" intensity={4.2} distance={95} decay={0.65} />
      <pointLight color="#7cb3ff" intensity={1.5} distance={120} decay={0.5} />
    </group>
  );
});
