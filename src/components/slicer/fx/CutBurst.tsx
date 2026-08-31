import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useFx } from "./store";
import { makeEnergyMaterial, makeRibbonMaterial, tickGlow } from "./shaders";
import { useSlicer } from "../store";

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

function planeQuat(normal: [number, number, number]) {
  _z.set(normal[0], normal[1], normal[2]).normalize();
  _x.set(0, 1, 0).cross(_z);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).cross(_z);
  _x.normalize();
  _y.copy(_z).cross(_x).normalize();
  _m.makeBasis(_x, _y, _z);
  return _q.setFromRotationMatrix(_m).clone();
}

function ImpactRing({
  origin,
  normal,
  born,
  power,
}: {
  origin: [number, number, number];
  normal: [number, number, number];
  born: number;
  power: number;
}) {
  const mat = useMemo(() => makeEnergyMaterial(), []);
  const quat = useMemo(() => planeQuat(normal), [normal]);
  const flash = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#7dfff0",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  useFrame(() => {
    const age = (performance.now() - born) / 1000;
    const t = Math.min(1, age / 0.42);
    const fade = 1 - t;
    mat.uniforms.uIntensity.value = fade * fade * (0.55 + power * 0.25);
    flash.opacity = fade * fade * 0.85;
  });

  const scale = 0.22 + power * 0.12;
  return (
    <group position={origin} quaternion={quat} renderOrder={21}>
      <mesh>
        <ringGeometry args={[0.04, 0.09, 28]} />
        <primitive object={mat} attach="material" />
      </mesh>
      <mesh scale={[scale, scale, scale]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <primitive object={flash} attach="material" />
      </mesh>
    </group>
  );
}

function BurstMesh({
  origin,
  normal,
  born,
}: {
  origin: [number, number, number];
  normal: [number, number, number];
  born: number;
}) {
  const mat = useMemo(() => makeEnergyMaterial(), []);
  const quat = useMemo(() => planeQuat(normal), [normal]);

  useFrame(() => {
    const age = (performance.now() - born) / 1000;
    const t = Math.min(1, age / 0.55);
    const fade = 1 - t;
    mat.uniforms.uIntensity.value = fade * fade * 0.28;
  });

  return (
    <mesh position={origin} quaternion={quat} renderOrder={20}>
      <planeGeometry args={[0.2, 0.008]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

function WorldRibbon() {
  const pts = useFx((s) => s.worldStroke);
  const mat = useMemo(() => makeRibbonMaterial(), []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 24, 1);
    return g;
  }, []);

  useFrame(({ camera }) => {
    if (pts.length < 2) {
      geo.setDrawRange(0, 0);
      return;
    }
    const up = camera.up;
    const positions = geo.attributes.position as THREE.BufferAttribute;
    const segs = 24;
    const half = 0.01;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const fi = t * (pts.length - 1);
      const i0 = Math.floor(fi);
      const i1 = Math.min(pts.length - 1, i0 + 1);
      const f = fi - i0;
      const ax = pts[i0][0] + (pts[i1][0] - pts[i0][0]) * f;
      const ay = pts[i0][1] + (pts[i1][1] - pts[i0][1]) * f;
      const az = pts[i0][2] + (pts[i1][2] - pts[i0][2]) * f;
      let tx = 0;
      let ty = 1;
      let tz = 0;
      if (i1 !== i0) {
        tx = pts[i1][0] - pts[i0][0];
        ty = pts[i1][1] - pts[i0][1];
        tz = pts[i1][2] - pts[i0][2];
      }
      // side = normalize(cross(tangent, view-ish up))
      let sx = ty * up.z - tz * up.y;
      let sy = tz * up.x - tx * up.z;
      let sz = tx * up.y - ty * up.x;
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx = (sx / sl) * half;
      sy = (sy / sl) * half;
      sz = (sz / sl) * half;
      const iTop = 0 * 25 + i;
      const iBot = 1 * 25 + i;
      positions.setXYZ(iTop, ax + sx, ay + sy, az + sz);
      positions.setXYZ(iBot, ax - sx, ay - sy, az - sz);
    }
    positions.needsUpdate = true;
    geo.computeVertexNormals();
    geo.setDrawRange(0, Infinity);
    mat.uniforms.uIntensity.value = 1;
  });

  if (pts.length < 2) return null;
  return (
    <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={19} />
  );
}

export function CutFx() {
  const bursts = useFx((s) => s.bursts);
  const impacts = useFx((s) => s.impacts);
  const cutting = useSlicer((s) => s.cutting);
  const snapAt = useFx((s) => s.realtimeSnapAt);

  useFrame(({ clock }) => {
    tickGlow(clock.elapsedTime, cutting);
    useFx.getState().prune(performance.now());
  });

  return (
    <>
      <WorldRibbon />
      {bursts.map((b) => (
        <BurstMesh key={b.id} origin={b.origin} normal={b.normal} born={b.born} />
      ))}
      {impacts.map((i) => (
        <ImpactRing key={i.id} origin={i.origin} normal={i.normal} born={i.born} power={i.power} />
      ))}
      {snapAt ? <TimeSnap born={snapAt} /> : null}
    </>
  );
}

function TimeSnap({ born }: { born: number }) {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#7dfff0",
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  const ring = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const age = (performance.now() - born) / 1000;
    const mesh = ring.current;
    if (!mesh) return;
    const t = Math.min(1, age / 0.38);
    const s = 0.2 + t * 4.6;
    mesh.scale.set(s, s, s);
    mat.opacity = (1 - t) * (1 - t) * 0.55;
    mesh.visible = t < 1;
  });
  return (
    <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} position={[0, 1.1, -1.4]} renderOrder={22} userData={{ laserIgnore: true }}>
      <ringGeometry args={[0.42, 0.5, 48]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}
