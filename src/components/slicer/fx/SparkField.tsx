import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useFx } from "./store";
import { makeSparkMaterial } from "./shaders";
import { createParticleCompute, type ParticleCompute } from "./webgpuCompute";

const COUNT = 512;

declare global {
  interface Window {
    __gpuFx?: { backend: "webgpu" | "shader"; particles: number };
  }
}

export function SparkField() {
  const mat = useMemo(() => makeSparkMaterial(), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute("aVel", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute("aBirth", new THREE.BufferAttribute(new Float32Array(COUNT), 1));
    g.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(COUNT), 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(COUNT), 1));
    return g;
  }, []);

  const cursor = useRef(0);
  const compute = useRef<ParticleCompute | null>(null);
  const lastSpark = useRef(0);

  useEffect(() => {
    let dead = false;
    void createParticleCompute(COUNT).then((gpu) => {
      if (dead) {
        gpu?.destroy();
        return;
      }
      compute.current = gpu;
      if (typeof window !== "undefined") {
        window.__gpuFx = { backend: gpu ? "webgpu" : "shader", particles: COUNT };
      }
    });
    if (typeof window !== "undefined" && !window.__gpuFx) {
      window.__gpuFx = { backend: "shader", particles: COUNT };
    }
    return () => {
      dead = true;
      compute.current?.destroy();
      compute.current = null;
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    mat.uniforms.uTime.value = t;

    const gpu = compute.current;
    mat.uniforms.uIntegrate.value = gpu ? 0 : 1;
    if (gpu) {
      gpu.step(dt, t);
      const data = gpu.read();
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      const life = geo.getAttribute("aLife") as THREE.BufferAttribute;
      const size = geo.getAttribute("aSize") as THREE.BufferAttribute;
      for (let i = 0; i < COUNT; i++) {
        const o = i * 8;
        pos.setXYZ(i, data[o], data[o + 1], data[o + 2]);
        life.setX(i, data[o + 3]);
        size.setX(i, data[o + 7]);
      }
      pos.needsUpdate = true;
      life.needsUpdate = true;
      size.needsUpdate = true;
    }

    const sparks = useFx.getState().sparks;
    const latest = sparks[sparks.length - 1];
    if (latest && latest.born !== lastSpark.current) {
      lastSpark.current = latest.born;
      emit(latest.origin, latest.normal, latest.count, t, geo, cursor, gpu, latest.kind);
    }
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

function emit(
  origin: [number, number, number],
  normal: [number, number, number],
  n: number,
  time: number,
  geo: THREE.BufferGeometry,
  cursor: { current: number },
  gpu: ParticleCompute | null,
  kind: "cut" | "impact" | "dust" = "cut",
) {
  if (gpu && kind !== "dust") {
    gpu.spawn(origin, normal, n);
    return;
  }
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const vel = geo.getAttribute("aVel") as THREE.BufferAttribute;
  const birth = geo.getAttribute("aBirth") as THREE.BufferAttribute;
  const life = geo.getAttribute("aLife") as THREE.BufferAttribute;
  const size = geo.getAttribute("aSize") as THREE.BufferAttribute;
  const impact = kind === "impact";
  const dust = kind === "dust";
  for (let i = 0; i < n; i++) {
    const idx = (cursor.current + i) % COUNT;
    const side = Math.random() > 0.5 ? 1 : -1;
    const speed = dust
      ? 0.35 + Math.random() * 0.85
      : (impact ? 0.9 : 0.35) + Math.random() * (impact ? 2.4 : 0.9);
    const spread = dust ? 0.16 : impact ? 0.08 : 0.02;
    pos.setXYZ(
      idx,
      origin[0] + (Math.random() - 0.5) * spread,
      origin[1] + (dust ? 0.02 : 0) + (Math.random() - 0.5) * (dust ? 0.04 : spread),
      origin[2] + (Math.random() - 0.5) * spread,
    );
    vel.setXYZ(
      idx,
      dust ? (Math.random() - 0.5) * 1.4 : normal[0] * side * speed + (Math.random() - 0.5) * (impact ? 1.1 : 0.25),
      dust ? 0.4 + Math.random() * 1.1 : normal[1] * side * speed + Math.random() * (impact ? 1.8 : 0.45) + (impact ? 0.4 : 0),
      dust ? (Math.random() - 0.5) * 1.4 : normal[2] * side * speed + (Math.random() - 0.5) * (impact ? 1.1 : 0.25),
    );
    birth.setX(idx, time);
    life.setX(idx, dust ? 0.45 + Math.random() * 0.4 : (impact ? 0.35 : 0.18) + Math.random() * (impact ? 0.4 : 0.18));
    size.setX(idx, dust ? 2.2 + Math.random() * 2.2 : (impact ? 1.8 : 1.1) + Math.random() * (impact ? 1.6 : 0.8));
  }
  cursor.current = (cursor.current + n) % COUNT;
  pos.needsUpdate = true;
  vel.needsUpdate = true;
  birth.needsUpdate = true;
  life.needsUpdate = true;
  size.needsUpdate = true;
}
