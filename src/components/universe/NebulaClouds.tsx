import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  nebulaCloudFragmentShader,
  nebulaCloudVertexShader,
} from '../../shaders/galaxyShaders';

interface NebulaCloudsProps {
  intensity: number;
  motionEnabled: boolean;
}

interface CloudLayer {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  seed: number;
  colorA: string;
  colorB: string;
  baseOpacity: number;
}

const CLOUD_LAYERS: CloudLayer[] = [
  {
    position: [-26, 8, -46],
    rotation: [0.2, 0.35, 0.1],
    scale: 68,
    seed: 1.4,
    colorA: '#0b1938',
    colorB: '#1f4178',
    baseOpacity: 0.22,
  },
  {
    position: [32, -10, -40],
    rotation: [-0.15, -0.4, 0.25],
    scale: 62,
    seed: 4.8,
    colorA: '#0d1b3a',
    colorB: '#2d326b',
    baseOpacity: 0.18,
  },
  {
    position: [8, 22, 54],
    rotation: [0.32, Math.PI - 0.18, -0.1],
    scale: 72,
    seed: 7.2,
    colorA: '#09162e',
    colorB: '#164e63',
    baseOpacity: 0.16,
  },
  {
    position: [-42, -14, 34],
    rotation: [-0.22, 0.9, 0.3],
    scale: 58,
    seed: 11.5,
    colorA: '#131636',
    colorB: '#472c58',
    baseOpacity: 0.14,
  },
  {
    position: [46, 16, 28],
    rotation: [0.1, -0.95, -0.2],
    scale: 64,
    seed: 15.9,
    colorA: '#081833',
    colorB: '#1e3a6d',
    baseOpacity: 0.18,
  },
  {
    position: [0, -34, -22],
    rotation: [-1.1, 0.1, 0.2],
    scale: 76,
    seed: 21.3,
    colorA: '#071126',
    colorB: '#1b3560',
    baseOpacity: 0.16,
  },
];

const SHARED_CLOUD_PLANE = new THREE.PlaneGeometry(1, 1);

function NebulaCloudPlane({
  layer,
  intensity,
  motionEnabled,
}: {
  layer: CloudLayer;
  intensity: number;
  motionEnabled: boolean;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMotion: { value: motionEnabled ? 1 : 0 },
      uOpacity: { value: layer.baseOpacity * intensity },
      uSeed: { value: layer.seed },
      uColorA: { value: new THREE.Color(layer.colorA) },
      uColorB: { value: new THREE.Color(layer.colorB) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layer],
  );

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    if (motionEnabled) {
      mat.uniforms.uTime.value += Math.min(delta, 0.05);
    }
    const targetMotion = motionEnabled ? 1 : 0;
    if (Math.abs(mat.uniforms.uMotion.value - targetMotion) > 0.002) {
      mat.uniforms.uMotion.value = THREE.MathUtils.lerp(
        mat.uniforms.uMotion.value,
        targetMotion,
        0.08,
      );
    } else {
      mat.uniforms.uMotion.value = targetMotion;
    }
    mat.uniforms.uOpacity.value = layer.baseOpacity * intensity;
  });

  return (
    <mesh
      position={layer.position}
      rotation={layer.rotation}
      scale={[layer.scale, layer.scale, 1]}
      geometry={SHARED_CLOUD_PLANE}
    >
      <shaderMaterial
        ref={matRef}
        vertexShader={nebulaCloudVertexShader}
        fragmentShader={nebulaCloudFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export const NebulaClouds = memo(function NebulaClouds({
  intensity,
  motionEnabled,
}: NebulaCloudsProps) {
  return (
    <group>
      {CLOUD_LAYERS.map((layer) => (
        <NebulaCloudPlane
          key={layer.seed}
          layer={layer}
          intensity={intensity}
          motionEnabled={motionEnabled}
        />
      ))}
    </group>
  );
});
