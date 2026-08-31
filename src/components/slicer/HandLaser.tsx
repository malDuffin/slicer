import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyCutFromHandle } from "./cut";
import { findHandleByObject } from "./registry";
import { planeFromSwipe } from "./clip";
import { useFx } from "./fx/store";
import { makeLaserMaterial } from "./fx/shaders";
import { setLaserHum, unlockAudio } from "./audio";

const RANGE = 6.5;
const _up = new THREE.Vector3(0, 1, 0);
const _hit = new THREE.Vector3();
const _n = new THREE.Vector3();
const _side = new THREE.Vector3();
const _off = new THREE.Vector3();
const raycaster = new THREE.Raycaster();

function beamPlane(point: THREE.Vector3, dir: THREE.Vector3) {
  _n.crossVectors(dir, _up);
  if (_n.lengthSq() < 1e-8) _n.crossVectors(dir, _side.set(1, 0, 0));
  _n.normalize();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(_n, point);
}

function tryCut(
  handle: NonNullable<ReturnType<typeof findHandleByObject>>,
  point: THREE.Vector3,
  dir: THREE.Vector3,
  prev: THREE.Vector3 | null,
) {
  const planes: Array<THREE.Plane | null> = [];
  if (prev && prev.distanceTo(point) > 0.008) planes.push(planeFromSwipe(prev, point, dir));
  planes.push(beamPlane(point, dir));
  if (prev && prev.distanceTo(point) > 0.008) planes.push(planeFromSwipe(prev, point, _up));
  for (const plane of planes) {
    if (plane && applyCutFromHandle(handle, plane, 55)) return true;
  }
  return false;
}

function firstPieceHit(scene: THREE.Scene, origin: THREE.Vector3, dir: THREE.Vector3) {
  raycaster.set(origin, dir);
  raycaster.far = RANGE;
  const hits = raycaster.intersectObjects(scene.children, true);
  let visual = RANGE;
  let piece: THREE.Intersection | null = null;
  for (const h of hits) {
    if (h.object.userData?.laserIgnore) continue;
    if (visual === RANGE) visual = h.distance;
    if (!piece && findHandleByObject(h.object)) piece = h;
  }
  return { visual: piece ? piece.distance : visual, piece };
}

type LaserProps = {
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  ready: boolean;
  hot: boolean;
};

export function LaserBeam({ origin, dir, ready, hot }: LaserProps) {
  const group = useRef<THREE.Group>(null);
  const impact = useRef<THREE.Mesh>(null);
  const muzzle = useRef<THREE.Mesh>(null);
  const lastHit = useRef<THREE.Vector3 | null>(null);
  const lastSpark = useRef(0);
  const { scene } = useThree();

  const coreMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#f4fffb",
        transparent: true,
        opacity: 0.95,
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
        opacity: 0.28,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const sheetMat = useMemo(() => makeLaserMaterial(), []);
  const orbMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#e8fff8",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      coreMat.dispose();
      glowMat.dispose();
      sheetMat.dispose();
      orbMat.dispose();
    };
  }, [coreMat, glowMat, sheetMat, orbMat]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const live = ready && dir.lengthSq() > 1e-8;
    g.visible = live;
    if (muzzle.current) muzzle.current.visible = live;
    if (!live) {
      lastHit.current = null;
      return;
    }

    const lenDir = dir;
    let { visual: hitDist, piece: pieceHit } = firstPieceHit(scene, origin, lenDir);

    if (hot && !pieceHit) {
      _side.crossVectors(lenDir, _up);
      if (_side.lengthSq() < 1e-8) _side.set(1, 0, 0);
      _side.normalize();
      const offsets = [0.012, -0.012, 0.024, -0.024];
      for (const o of offsets) {
        _off.copy(origin).addScaledVector(_side, o);
        const probe = firstPieceHit(scene, _off, lenDir);
        if (probe.piece) {
          pieceHit = probe.piece;
          hitDist = probe.visual;
          break;
        }
        _off.copy(origin).addScaledVector(_up, o);
        const probeY = firstPieceHit(scene, _off, lenDir);
        if (probeY.piece) {
          pieceHit = probeY.piece;
          hitDist = probeY.visual;
          break;
        }
      }
    }

    g.position.copy(origin).addScaledVector(lenDir, hitDist * 0.5);
    g.quaternion.setFromUnitVectors(_up, lenDir);
    g.scale.set(hot ? 1 : 0.45, Math.max(0.02, hitDist), hot ? 1 : 0.45);
    coreMat.opacity = hot ? 0.95 : 0.55;
    glowMat.opacity = hot ? 0.28 : 0.16;

    if (impact.current) {
      impact.current.visible = true;
      impact.current.position.copy(origin).addScaledVector(lenDir, hitDist);
      impact.current.scale.setScalar((hot ? 0.014 : 0.008) + 0.004 * Math.sin(clock.elapsedTime * 22));
    }
    if (muzzle.current) {
      muzzle.current.position.copy(origin);
      muzzle.current.scale.setScalar((hot ? 0.014 : 0.008) + 0.004 * Math.sin(clock.elapsedTime * 18));
    }

    if (hot && pieceHit) {
      _hit.copy(pieceHit.point);
      const handle = findHandleByObject(pieceHit.object);
      if (handle) tryCut(handle, _hit, lenDir, lastHit.current);
      if (!lastHit.current) lastHit.current = _hit.clone();
      else lastHit.current.copy(_hit);

      const now = performance.now();
      if (now - lastSpark.current > 90) {
        lastSpark.current = now;
        useFx.getState().burst([_hit.x, _hit.y, _hit.z], [lenDir.x, lenDir.y, lenDir.z]);
      }
    } else {
      lastHit.current = null;
    }
  });

  return createPortal(
    <>
      <group ref={group} visible={false}>
        <mesh userData={{ laserIgnore: true }}>
          <cylinderGeometry args={[0.0018, 0.0018, 1, 8]} />
          <primitive object={coreMat} attach="material" />
        </mesh>
        <mesh userData={{ laserIgnore: true }}>
          <cylinderGeometry args={[0.01, 0.01, 1, 12]} />
          <primitive object={glowMat} attach="material" />
        </mesh>
        <mesh userData={{ laserIgnore: true }}>
          <planeGeometry args={[0.04, 1]} />
          <primitive object={sheetMat} attach="material" />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]} userData={{ laserIgnore: true }}>
          <planeGeometry args={[0.04, 1]} />
          <primitive object={sheetMat} attach="material" />
        </mesh>
      </group>
      <mesh ref={impact} userData={{ laserIgnore: true }} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <primitive object={orbMat} attach="material" />
      </mesh>
      <mesh ref={muzzle} userData={{ laserIgnore: true }} visible={false}>
        <sphereGeometry args={[1, 12, 12]} />
        <primitive object={orbMat} attach="material" />
      </mesh>
    </>,
    scene,
  );
}

export function useLaserToggle(on: boolean) {
  const prev = useRef(false);
  useEffect(() => {
    if (on === prev.current) return;
    prev.current = on;
    if (on) unlockAudio();
    setLaserHum(on);
    return () => {
      if (prev.current) {
        setLaserHum(false);
        prev.current = false;
      }
    };
  }, [on]);
}
