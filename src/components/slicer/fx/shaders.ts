import * as THREE from "three";

export const ACCENT = new THREE.Color("#7ee8c8");
export const ACCENT_HOT = new THREE.Color("#e8fff8");

export const glowUniforms = {
  uTime: { value: 0 },
  uPulse: { value: 0 },
  uIntensity: { value: 1 },
};

export function tickGlow(time: number, cutting: boolean) {
  glowUniforms.uTime.value = time;
  glowUniforms.uPulse.value = cutting ? 0.28 + 0.12 * Math.sin(time * 14) : 0.08 + 0.04 * Math.sin(time * 3);
}

const ENERGY_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ENERGY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;

void main() {
  float along = vUv.x;
  float across = abs(vUv.y - 0.5) * 2.0;
  float core = pow(1.0 - across, 4.5);
  float halo = pow(1.0 - across, 2.4) * 0.08;
  float ends = smoothstep(0.0, 0.08, along) * smoothstep(1.0, 0.92, along);
  float scan = 0.82 + 0.1 * sin(along * 40.0 - uTime * 22.0);
  float energy = (core * 0.7 + halo) * ends * scan * uIntensity * 0.35;
  vec3 col = mix(vec3(0.18, 0.78, 0.64), vec3(0.92, 1.0, 0.97), core);
  gl_FragColor = vec4(col * energy, energy);
}
`;

export function makeEnergyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: glowUniforms.uTime,
      uIntensity: { value: 1 },
    },
    vertexShader: ENERGY_VERT,
    fragmentShader: ENERGY_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

const FRESNEL_VERT = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vViewDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRESNEL_FRAG = /* glsl */ `
uniform float uIntensity;
uniform vec3 uColor;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
void main() {
  float fres = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.4);
  float glow = fres * uIntensity;
  gl_FragColor = vec4(uColor * glow, glow * 0.85);
}
`;

export function makeFresnelMaterial(intensity = 0.85) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: intensity },
      uColor: { value: ACCENT.clone() },
    },
    vertexShader: FRESNEL_VERT,
    fragmentShader: FRESNEL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

const EDGE_VERT = /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const EDGE_FRAG = /* glsl */ `
uniform float uPulse;
uniform vec3 uColor;
void main() {
  float g = 0.42 + uPulse * 0.12;
  gl_FragColor = vec4(uColor * g, 0.28 + uPulse * 0.08);
}
`;

export function makeEdgeGlowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPulse: glowUniforms.uPulse,
      uColor: { value: ACCENT.clone() },
    },
    vertexShader: EDGE_VERT,
    fragmentShader: EDGE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

const LAVA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LAVA_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
void main() {
  float across = abs(vUv.y - 0.5) * 2.0;
  float along = vUv.x;
  float core = pow(1.0 - across, 3.2);
  float halo = pow(1.0 - across, 1.35);
  float boil = 0.55 + 0.45 * sin(along * 28.0 - uTime * 9.0) * sin(along * 7.0 + uTime * 4.0);
  float flicker = 0.75 + 0.25 * sin(uTime * 17.0 + along * 5.0);
  vec3 ember = vec3(0.55, 0.03, 0.0);
  vec3 lava = vec3(1.0, 0.22, 0.02);
  vec3 flame = vec3(1.0, 0.72, 0.12);
  vec3 col = mix(ember, lava, halo);
  col = mix(col, flame, core * boil);
  float alpha = (halo * 0.55 + core) * flicker;
  gl_FragColor = vec4(col * (0.9 + core * 1.6), alpha);
}
`;

export function makeLavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: glowUniforms.uTime },
    vertexShader: LAVA_VERT,
    fragmentShader: LAVA_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

const SPARK_VERT = /* glsl */ `
attribute vec3 aVel;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
uniform float uTime;
uniform float uGravity;
uniform float uIntegrate;
varying float vFade;
void main() {
  float age = max(0.0, uTime - aBirth);
  float t = clamp(age / max(aLife, 0.001), 0.0, 1.0);
  vFade = 1.0 - t;
  vec3 p = position;
  if (uIntegrate > 0.5) {
    p += aVel * age + vec3(0.0, uGravity * age * age, 0.0);
  } else {
    vFade = clamp(aLife * 1.7, 0.0, 1.0);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float fade = clamp(vFade, 0.0, 1.0);
  gl_PointSize = min(7.0, aSize * fade * (36.0 / max(1.2, -mv.z)));
  gl_Position = projectionMatrix * mv;
}
`;

const SPARK_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vFade;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = dot(uv, uv);
  if (d > 1.0) discard;
  float core = exp(-d * 7.0);
  float a = core * vFade * 0.85;
  vec3 col = mix(uColor, vec3(0.92, 1.0, 0.97), core * 0.35);
  gl_FragColor = vec4(col * a, a);
}
`;

export function makeSparkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGravity: { value: -4.8 },
      uIntegrate: { value: 1 },
      uColor: { value: ACCENT.clone() },
    },
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

const RIBBON_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
void main() {
  float across = abs(vUv.y - 0.5) * 2.0;
  float core = pow(1.0 - across, 3.2);
  float halo = pow(1.0 - across, 1.15) * 0.22;
  float head = smoothstep(0.0, 0.12, vUv.x);
  float pulse = 0.8 + 0.12 * sin(vUv.x * 28.0 - uTime * 16.0);
  float e = (core + halo) * head * pulse * uIntensity * 0.5;
  vec3 col = mix(vec3(0.2, 0.85, 0.7), vec3(1.0), core);
  gl_FragColor = vec4(col * e, e);
}
`;

export function makeRibbonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: glowUniforms.uTime,
      uIntensity: { value: 1 },
    },
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

const LASER_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LASER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
void main() {
  float along = vUv.y;
  float across = abs(vUv.x - 0.5) * 2.0;
  float core = pow(1.0 - across, 6.0);
  float halo = pow(1.0 - across, 1.8) * 0.45;
  float head = smoothstep(0.0, 0.02, along) * smoothstep(1.0, 0.92, along);
  float scan = 0.72 + 0.28 * sin(along * 70.0 - uTime * 36.0);
  float e = (core + halo) * head * scan * uIntensity;
  vec3 col = mix(uGlow, uCore, core);
  gl_FragColor = vec4(col * e, e);
}
`;

export function makeLaserMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: glowUniforms.uTime,
      uIntensity: { value: 0.85 },
      uCore: { value: ACCENT_HOT.clone() },
      uGlow: { value: ACCENT.clone() },
    },
    vertexShader: LASER_VERT,
    fragmentShader: LASER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}
