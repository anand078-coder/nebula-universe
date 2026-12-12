import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityPreset } from '../../types/universe';
import {
  starfieldFragmentShader,
  starfieldVertexShader,
} from '../../shaders/galaxyShaders';
import { createSeededRandom } from '../../utils/seededRandom';

interface AmbientDustProps {
  quality: QualityPreset;
  motionEnabled: boolean;
}

const DUST_COUNTS: Record<QualityPreset, number> = {
  low: 350,
  balanced: 700,
  high: 1100,
};

export const AmbientDust = memo(function AmbientDust({
  quality,
  motionEnabled,
}: AmbientDustProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const { gl } = useThree();
  const count = DUST_COUNTS[quality];

  const geometry = useMemo(() => {
    const rand = createSeededRandom(33017);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const alphas = new Float32Array(count);

    const dustCool = new THREE.Color('#7da8e0');
    const dustWarm = new THREE.Color('#d9c2a3');
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = 7 + rand() * 38;
      const theta = rand() * Math.PI * 2;
      const y = (rand() - 0.5) * 18;

      positions[i3] = Math.cos(theta) * r;
      positions[i3 + 1] = y;
      positions[i3 + 2] = Math.sin(theta) * r;

      c.copy(dustCool).lerp(dustWarm, rand() * 0.45);
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;

      scales[i] = 0.5 + rand() * 1.1;
      phases[i] = rand() * Math.PI * 2;
      alphas[i] = 0.14 + rand() * 0.22;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    return geo;
  }, [count]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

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
    if (matRef.current) {
      if (motionEnabled) {
        matRef.current.uniforms.uTime.value += dt;
      }
      const targetMotion = motionEnabled ? 1 : 0;
      if (Math.abs(matRef.current.uniforms.uMotion.value - targetMotion) > 0.002) {
        matRef.current.uniforms.uMotion.value = THREE.MathUtils.lerp(
          matRef.current.uniforms.uMotion.value,
          targetMotion,
          0.08,
        );
      } else {
        matRef.current.uniforms.uMotion.value = targetMotion;
      }
    }
    if (pointsRef.current && motionEnabled) {
      pointsRef.current.rotation.y -= dt * 0.004;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        vertexShader={starfieldVertexShader}
        fragmentShader={starfieldFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
});
