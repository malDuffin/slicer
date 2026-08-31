import { useMemo } from "react";
import * as THREE from "three";

const VERT = /* glsl */ `
varying vec2 vXz;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vXz = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
varying vec2 vXz;
uniform float uFade;
float line(float x, float s, float w) {
  float g = abs(fract(x / s - 0.5) - 0.5) / max(1e-5, fwidth(x / s) * w);
  return 1.0 - min(g, 1.0);
}
void main() {
  vec2 p = vXz;
  float fine = max(line(p.x, 0.1, 0.85), line(p.y, 0.1, 0.85));
  float mid = max(line(p.x, 0.5, 1.15), line(p.y, 0.5, 1.15));
  float major = max(line(p.x, 1.0, 1.55), line(p.y, 1.0, 1.55));
  vec3 paper = vec3(0.90, 0.88, 0.80);
  vec3 ink = vec3(0.38, 0.56, 0.78);
  vec3 bold = vec3(0.20, 0.36, 0.58);
  vec3 col = mix(paper, ink, fine * 0.32);
  col = mix(col, ink, mid * 0.5);
  col = mix(col, bold, major * 0.8);
  float fade = smoothstep(uFade, uFade * 0.72, length(p));
  gl_FragColor = vec4(col, fade);
}
`;

export function GraphPaper({ size = 14 }: { size?: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: { uFade: { value: size * 0.48 } },
      }),
    [size],
  );
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.006, 0]}
      receiveShadow
      userData={{ laserIgnore: true }}
      material={mat}
    >
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}
