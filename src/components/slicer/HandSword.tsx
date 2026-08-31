import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyCutFromHandle } from "./cut";
import { findHandleByObject } from "./registry";
import { planeFromSwipe } from "./clip";
import { useFx } from "./fx/store";
import { makeLaserMaterial } from "./fx/shaders";
import { setLaserHum, unlockAudio } from "./audio";

const BLADE = 0.72;
const HILT = 0.13;
const SAMPLES = 8;
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _sample = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _motion = new THREE.Vector3();
const _n = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const raycaster = new THREE.Raycaster();

/** Local +Y blade, parented to a wrist / grip space so it stays in the hand. */
export function LaserSword() {
  const group = useRef<THREE.Group>(null);
  const blade = useRef<THREE.Group>(null);
  const ignite = useRef(0);
  const prevSamples = useRef<THREE.Vector3[] | null>(null);
  const lastSpark = useRef(0);
  const { scene } = useThree();

  const coreMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#f4fffb",
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#7ee8c8",
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const sheetMat = useMemo(() => makeLaserMaterial(), []);
  const hiltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#2a2c2e",
        roughness: 0.45,
        metalness: 0.7,
      }),
    [],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#7ee8c8",
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    unlockAudio();
    setLaserHum(true);
    return () => {
      setLaserHum(false);
      coreMat.dispose();
      glowMat.dispose();
      sheetMat.dispose();
      hiltMat.dispose();
      ringMat.dispose();
    };
  }, [coreMat, glowMat, sheetMat, hiltMat, ringMat]);

  useFrame((_, dt) => {
    const g = group.current;
    const b = blade.current;
    if (!g) return;

    ignite.current = Math.min(1, ignite.current + dt * 5.5);
    const extend = ignite.current * ignite.current;
    const len = Math.max(0.04, BLADE * extend);
    if (b) {
      b.position.set(0, HILT * 0.5 + len * 0.5, 0);
      b.scale.set(1, len, 1);
    }
    if (extend < 0.35) return;

    g.getWorldPosition(_origin);
    g.getWorldDirection(_dir);
    // group +Y is the blade; getWorldDirection is +Z — use the transformed up axis
    _dir.set(0, 1, 0).transformDirection(g.matrixWorld).normalize();

    raycaster.set(_origin, _dir);
    raycaster.far = HILT * 0.5 + len;
    const stab = raycaster.intersectObjects(scene.children, true);
    for (const h of stab) {
      if (h.object.userData?.laserIgnore) continue;
      const handle = findHandleByObject(h.object);
      if (!handle) continue;
      _hit.copy(h.point);
      _n.crossVectors(_dir, _up);
      if (_n.lengthSq() < 1e-8) _n.set(1, 0, 0);
      else _n.normalize();
      const plane =
        planeFromSwipe(_origin, _hit, _up) ??
        new THREE.Plane().setFromNormalAndCoplanarPoint(_n, _hit);
      applyCutFromHandle(handle, plane, 50);
      break;
    }

    const samples = prevSamples.current ?? Array.from({ length: SAMPLES }, () => new THREE.Vector3());
    if (!prevSamples.current) prevSamples.current = samples;

    for (let i = 0; i < SAMPLES; i++) {
      const t = (i + 0.5) / SAMPLES;
      _sample.copy(_origin).addScaledVector(_dir, t * len);
      _prev.copy(samples[i]);
      const hadPrev = _prev.lengthSq() > 0;
      samples[i].copy(_sample);
      if (!hadPrev) continue;
      _motion.copy(_sample).sub(_prev);
      const sweepLen = _motion.length();
      if (sweepLen < 0.008) continue;
      _motion.multiplyScalar(1 / sweepLen);
      raycaster.set(_prev, _motion);
      raycaster.far = sweepLen + 0.02;
      const swept = raycaster.intersectObjects(scene.children, true);
      for (const h of swept) {
        if (h.object.userData?.laserIgnore) continue;
        const handle = findHandleByObject(h.object);
        if (!handle) continue;
        _hit.copy(h.point);
        const plane = planeFromSwipe(_prev, _sample, _dir);
        if (plane) applyCutFromHandle(handle, plane, 50);
        const now = performance.now();
        if (now - lastSpark.current > 70) {
          lastSpark.current = now;
          useFx.getState().burst([_hit.x, _hit.y, _hit.z], [_dir.x, _dir.y, _dir.z]);
        }
        break;
      }
    }
  });

  return (
    <group ref={group} userData={{ laserIgnore: true }}>
      <mesh userData={{ laserIgnore: true }}>
        <cylinderGeometry args={[0.015, 0.017, HILT, 12]} />
        <primitive object={hiltMat} attach="material" />
      </mesh>
      <mesh position={[0, HILT * 0.48, 0]} userData={{ laserIgnore: true }}>
        <cylinderGeometry args={[0.021, 0.021, 0.016, 16]} />
        <primitive object={ringMat} attach="material" />
      </mesh>
      <group ref={blade}>
        <mesh userData={{ laserIgnore: true }}>
          <cylinderGeometry args={[0.007, 0.005, 1, 10]} />
          <primitive object={coreMat} attach="material" />
        </mesh>
        <mesh userData={{ laserIgnore: true }}>
          <cylinderGeometry args={[0.022, 0.016, 1, 12]} />
          <primitive object={glowMat} attach="material" />
        </mesh>
        <mesh userData={{ laserIgnore: true }}>
          <planeGeometry args={[0.07, 1]} />
          <primitive object={sheetMat} attach="material" />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]} userData={{ laserIgnore: true }}>
          <planeGeometry args={[0.07, 1]} />
          <primitive object={sheetMat} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
