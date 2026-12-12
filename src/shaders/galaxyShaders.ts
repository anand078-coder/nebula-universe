export const galaxyParticleVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotion;

  attribute float aScale;
  attribute float aTwinkleOffset;
  attribute float aAlpha;
  attribute float aRadiusNorm;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // Subtle differential orbital drift near the core vs outer arms
    float angularDrift = uTime * uMotion * mix(0.055, 0.012, aRadiusNorm);
    float s = sin(angularDrift);
    float c = cos(angularDrift);
    vec3 pos = position;
    pos.x = position.x * c - position.z * s;
    pos.z = position.x * s + position.z * c;

    // Gentle vertical breathing in outer arms
    pos.y += sin(uTime * 0.35 * uMotion + aTwinkleOffset) * 0.045 * aRadiusNorm;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.84 + 0.16 * sin(uTime * (1.2 + aRadiusNorm) * uMotion + aTwinkleOffset);
    vAlpha = aAlpha * twinkle;

    float size = aScale * uPixelRatio * (130.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = clamp(size, 0.85, 26.0);
  }
`;

export const galaxyParticleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv) * 2.0;
    if (dist > 1.0) discard;

    // Crisp luminous core + soft astronomical halo
    float core = exp(-dist * dist * 9.0);
    float halo = pow(max(0.0, 1.0 - dist), 2.6) * 0.45;
    float strength = core + halo;

    gl_FragColor = vec4(vColor * (0.9 + core * 0.65), strength * vAlpha);
  }
`;

export const starfieldVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotion;

  attribute float aScale;
  attribute float aPhase;
  attribute float aAlpha;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = 0.78 + 0.22 * sin(uTime * 0.9 * uMotion + aPhase);
    vAlpha = aAlpha * twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = aScale * uPixelRatio * (185.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = clamp(size, 0.75, 11.0);
  }
`;

export const starfieldFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv) * 2.0;
    if (dist > 1.0) discard;

    float pinpoint = exp(-dist * dist * 11.0);
    float soft = pow(max(0.0, 1.0 - dist), 3.0) * 0.32;
    gl_FragColor = vec4(vColor, (pinpoint + soft) * vAlpha);
  }
`;

export const nebulaCloudVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const nebulaCloudFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uMotion;
  uniform float uOpacity;
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      val += amp * noise(p);
      p = rot * p * 2.05;
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float radial = length(centered);
    float mask = smoothstep(1.0, 0.18, radial);
    if (mask <= 0.001) discard;

    vec2 drift = vec2(uTime * 0.008 * uMotion, -uTime * 0.005 * uMotion);
    float n1 = fbm(vUv * 3.2 + vec2(uSeed, uSeed * 1.7) + drift);
    float n2 = fbm(vUv * 5.8 - vec2(uSeed * 0.9, uSeed * 2.3) - drift * 0.7);
    float cloud = smoothstep(0.28, 0.82, n1 * 0.65 + n2 * 0.45);

    vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.85, n2));
    float alpha = cloud * mask * mask * uOpacity;

    gl_FragColor = vec4(col, alpha);
  }
`;

export const planetSurfaceVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vPositionWorld = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const planetSurfaceFragmentShader = /* glsl */ `
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uAtmosphereColor;
  uniform float uBandFrequency;
  uniform float uTime;
  uniform float uMotion;
  uniform float uHovered;

  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  varying vec3 vLocalPos;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash3(i + vec3(0, 0, 0)), hash3(i + vec3(1, 0, 0)), f.x),
        mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
        mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 4.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPositionWorld);

    // Primary illumination radiates from the central galactic core at origin (0,0,0)
    vec3 toCore = normalize(-vPositionWorld);
    // Subtle secondary starlight fill so dark side retains astronomical depth
    vec3 fillDir = normalize(vec3(0.4, 0.7, 0.5));

    float n = fbm3(vLocalPos * uBandFrequency + vec3(0.0, uTime * 0.015 * uMotion, 0.0));
    float bands = 0.5 + 0.5 * sin(vLocalPos.y * uBandFrequency * 3.1 + n * 3.8);
    vec3 albedo = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.25, 0.85, bands * 0.7 + n * 0.35));

    float coreDiffuse = max(dot(N, toCore), 0.0);
    float fillDiffuse = max(dot(N, fillDir), 0.0) * 0.14;
    float ambient = 0.08;

    // Soft atmospheric terminator scattering
    float terminator = smoothstep(-0.18, 0.35, dot(N, toCore));
    vec3 rimTint = uAtmosphereColor * pow(1.0 - max(dot(N, V), 0.0), 3.2) * (0.45 + 0.45 * terminator + 0.35 * uHovered);

    // Subtle specular highlight toward core
    vec3 H = normalize(toCore + V);
    float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.22 * coreDiffuse;

    vec3 color = albedo * (ambient + coreDiffuse * 1.15 + fillDiffuse) + rimTint + vec3(spec);
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const atmosphereRimVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vPositionWorld = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const atmosphereRimFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;

  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vPositionWorld);
    vec3 toCore = normalize(-vPositionWorld);

    float fresnel = pow(max(0.0, 0.72 - dot(N, V)), 2.8);
    float sunSide = smoothstep(-0.35, 0.65, dot(N, toCore));
    float alpha = fresnel * (0.38 + 0.62 * sunSide) * uIntensity;

    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.85));
  }
`;
