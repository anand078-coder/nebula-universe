import { useMemo } from 'react';
import * as THREE from 'three';

const skyVertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragmentShader = /* glsl */ `
  varying vec3 vDir;

  void main() {
    // Subtle midnight-blue galactic band tapering to deep astronomical black at the poles
    float band = exp(-abs(vDir.y) * 3.8);
    vec3 deepVoid = vec3(0.007, 0.012, 0.028);
    vec3 midnightBand = vec3(0.022, 0.044, 0.098);
    vec3 subtleTeal = vec3(0.015, 0.052, 0.088);

    float azimuthMix = 0.5 + 0.5 * sin(atan(vDir.z, vDir.x) * 2.0 + 0.8);
    vec3 col = mix(deepVoid, mix(midnightBand, subtleTeal, azimuthMix * 0.35), band * 0.85);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function SpaceBackdrop() {
  const uniforms = useMemo(() => ({}), []);

  return (
    <mesh scale={[-1, 1, 1]} frustumCulled={false}>
      <sphereGeometry args={[280, 32, 24]} />
      <shaderMaterial
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
