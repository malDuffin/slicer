import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import { slowAmount } from "../simTime";

export function SlowMoAir() {
  const light = useRef<THREE.PointLight>(null);
  const mat = useRef<THREE.PointsMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const amt = useRef(0);
  const { camera } = useThree();
  const session = useXR((s) => s.session);

  const geo = useMemo(() => {
    const n = 120;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 1] = Math.random() * 5;
      pos[i * 3 + 2] = -0.6 - Math.random() * 14;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((_, dt) => {
    const want = slowAmount();
    const k = want < amt.current ? dt * 22 : dt * 8;
    amt.current += (want - amt.current) * Math.min(1, k);
    const a = amt.current;
    if (light.current) light.current.intensity = a * 1.55;
    if (mat.current) {
      mat.current.opacity = a * 0.72;
      mat.current.size = 0.028 + a * 0.02;
    }
    const cam = camera as THREE.PerspectiveCamera;
    if (!session && cam.isPerspectiveCamera) {
      cam.fov = 42 - a * 2;
      cam.updateProjectionMatrix();
    }
    const attr = pts.current?.geometry.getAttribute("position");
    if (attr && a > 0.02 && a < 0.72) {
      const arr = attr.array as Float32Array;
      const drift = dt * (0.08 + (1 - a) * 0.4);
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += drift * 0.15;
        if (arr[i] > 5) arr[i] = 0;
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group userData={{ laserIgnore: true }}>
      <pointLight ref={light} position={[0, 1.55, -1.2]} color="#7dfff0" intensity={0} distance={12} />
      <points ref={pts} geometry={geo} frustumCulled={false}>
        <pointsMaterial
          ref={mat}
          color="#c8fff6"
          size={0.03}
          transparent
          opacity={0}
          depthWrite={false}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
