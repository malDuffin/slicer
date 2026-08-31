import { useCallback, useEffect, useRef, useState } from "react";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { PieceBody } from "./PieceBody";
import { useSlicer } from "./store";
import { catalogItem } from "./objects";
import { levelById } from "./levels";
import type { Piece } from "./types";
import type { PhysBody } from "./box3d/api";
import { PhysicsBody } from "./physics/Body";
import { Glue } from "./Glue";
import { CutFx } from "./fx/CutBurst";
import { SparkField } from "./fx/SparkField";
import { ImpactWatch } from "./fx/ImpactWatch";
import { useFx } from "./fx/store";
import { FaceBonk, FaceCollider, FacePunchCam } from "./fx/FaceBonk";
import { XrHud } from "./XrHud";
import { GroundDebug } from "./GroundDebug";
import { GraphPaper } from "./GraphPaper";
import { VolleyBrickWall } from "./BrickWall";
import { SharePad, SharePadGate } from "./SharePad";
import { SlowMoAir } from "./fx/SlowMoAir";
import { BulletTimeCam, TimeSliceGhosts } from "./fx/BulletTime";
import { WinBounce } from "./WinBounce";
import { getPieceBody } from "./registry";
import { VOLLEY_CAM, VOLLEY_LOOK, VOLLEY_SETTLE_S, VOLLEY_WALL_H, VOLLEY_WALL_T, VOLLEY_WALL_W, VOLLEY_WALL_Z } from "./volley";

function MeshGate() {
  const pending = useSlicer((s) => s.pendingShow);
  const n = useSlicer((s) => s.pieces.length);
  const frames = useRef(0);
  useFrame(() => {
    if (!pending || n < 1) {
      frames.current = 0;
      return;
    }
    frames.current += 1;
    if (frames.current >= 2) useSlicer.getState().markMeshShown();
  });
  return null;
}

function CameraRig({
  position,
  target,
  enabled,
}: {
  position: [number, number, number];
  target: [number, number, number];
  enabled: boolean;
}) {
  const { camera } = useThree();
  useEffect(() => {
    if (!enabled) return;
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  }, [camera, enabled, position, target]);
  return null;
}

const IDLE_MS = 250;

function AutoOrbit({
  target,
  userEnabled,
  speed = 1.05,
}: {
  target: [number, number, number];
  userEnabled: boolean;
  speed?: number;
}) {
  const [spin, setSpin] = useState(true);
  const timer = useRef(0);
  const cutting = useSlicer((s) => s.cutting);

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  const pause = useCallback(() => {
    window.clearTimeout(timer.current);
    setSpin(false);
  }, []);

  const resumeSoon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpin(true), IDLE_MS);
  }, []);

  useEffect(() => {
    if (cutting) {
      window.clearTimeout(timer.current);
      setSpin(true);
    }
  }, [cutting]);

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.8}
      maxDistance={10}
      target={target}
      enableRotate={userEnabled}
      enableZoom={userEnabled}
      enablePan={false}
      maxPolarAngle={Math.PI * 0.49}
      autoRotate={spin || cutting}
      autoRotateSpeed={cutting ? speed * 2.6 : speed}
      onStart={pause}
      onEnd={resumeSoon}
    />
  );
}

function VolleyCrest() {
  const mode = useSlicer((s) => s.mode);
  const shot = useSlicer((s) => s.volleyShot);
  const pieces = useSlicer((s) => s.pieces);
  const crested = useSlicer((s) => s.volleyCrestAt);
  const seenUp = useRef(false);
  useFrame(() => {
    if (mode !== "volley" || !shot?.fired) {
      seenUp.current = false;
      return;
    }
    if (crested || pieces.length < 1) return;
    for (const piece of pieces) {
      const body = getPieceBody(piece.id);
      if (!body) continue;
      const v = body.linvel();
      if (!Number.isFinite(v[1])) continue;
      if (v[1] > 0.18) seenUp.current = true;
      if (seenUp.current && v[1] <= 0.04) {
        useSlicer.getState().crestVolley();
        return;
      }
    }
  });
  return null;
}

function VolleyPitcher() {
  const mode = useSlicer((s) => s.mode);
  const shot = useSlicer((s) => s.volleyShot);
  const pieces = useSlicer((s) => s.pieces);
  useFrame(() => {
    if (mode !== "volley" || !shot || shot.fired || pieces.length < 1) return;
    const body = getPieceBody(pieces[0].id);
    if (!body) return;
    if (performance.now() < shot.at) {
      body.setLinvel([0, 0, 0]);
      body.setAngvel([0, 0, 0]);
      body.setTransform(shot.from, [0, 0, 0, 1]);
      return;
    }
    body.setDynamic();
    body.setLinvel(shot.vel);
    body.setAngvel(shot.ang);
    useSlicer.getState().fireVolley();
  });
  return null;
}

function VolleyWall() {
  return (
    <group>
      <PhysicsBody
        type="fixed"
        position={[0, VOLLEY_WALL_H / 2, VOLLEY_WALL_Z]}
        size={[VOLLEY_WALL_W, VOLLEY_WALL_H, VOLLEY_WALL_T]}
        friction={0.7}
        restitution={0.05}
      />
      <VolleyBrickWall />
    </group>
  );
}

function VolleyWatch() {
  const mode = useSlicer((s) => s.mode);
  const report = useSlicer((s) => s.splitReport);
  const pieces = useSlicer((s) => s.pieces);
  const lastCutAt = useSlicer((s) => s.lastCutAt);
  const grounded = useRef(0);
  const settled = useRef(0);
  useFrame((_, dt) => {
    if (mode !== "volley" || report) {
      grounded.current = 0;
      settled.current = 0;
      return;
    }
    if (pieces.length >= 2) {
      grounded.current = 0;
      let allDown = true;
      for (const piece of pieces) {
        if (piece.fixed) continue;
        const body = getPieceBody(piece.id);
        if (!body) {
          allDown = false;
          break;
        }
        const p = body.position();
        const v = body.linvel();
        const speed = Math.hypot(v[0], v[1], v[2]);
        if (!(p[1] < 1.2 && speed < 0.7 && Math.abs(v[1]) < 0.85)) {
          allDown = false;
          break;
        }
      }
      if (allDown) settled.current += dt;
      else settled.current = 0;
      const waited = performance.now() - lastCutAt;
      if (settled.current >= VOLLEY_SETTLE_S || waited > 4500) {
        for (const piece of pieces) {
          const body = getPieceBody(piece.id);
          const p = body?.position() ?? piece.position;
          useFx.getState().dust([p[0], 0.05, p[2]], 14);
        }
        useSlicer.getState().commitVolleySplit();
      }
      return;
    }
    const body = getPieceBody(pieces[0]?.id ?? "");
    if (!body) return;
    const y = body.position()[1];
    const v = body.linvel();
    const speed = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    if (y < 0.28 && speed < 1.6) {
      grounded.current += dt;
      if (grounded.current > 0.9) useSlicer.getState().missVolley();
    } else {
      grounded.current = 0;
    }
  });
  return null;
}

export function Scene() {
  const pieces = useSlicer((s) => s.pieces);
  const tool = useSlicer((s) => s.tool);
  const look = useSlicer((s) => s.look);
  const objectId = useSlicer((s) => s.objectId);
  const custom = useSlicer((s) => s.custom);
  const levelId = useSlicer((s) => s.levelId);
  const spin = levelById(levelId).spin;
  const mode = useSlicer((s) => s.mode);
  const physicsEngine = useSlicer((s) => s.physicsEngine);
  const session = useXR((s) => s.session);
  const xrMode = useXR((s) => s.mode);
  const { gl, scene } = useThree();
  const item = catalogItem(objectId, custom);
  const ar = xrMode === "immersive-ar";

  useEffect(() => {
    if (ar) {
      scene.background = null;
      gl.setClearColor(0x000000, 0);
    } else {
      gl.setClearColor("#070708", 1);
    }
  }, [ar, gl, scene]);

  const cutEnabled = tool === "cut";

  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>, _piece: Piece, _body: PhysBody | null) => {
      if (!cutEnabled) return;
      e.stopPropagation();
    },
    [cutEnabled],
  );

  const onPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>, _piece: Piece, _body: PhysBody | null) => {
      if (!cutEnabled) return;
      e.stopPropagation();
    },
    [cutEnabled],
  );

  const onPointerUp = useCallback(
    (e: ThreeEvent<PointerEvent>, _piece: Piece, _body: PhysBody | null) => {
      if (!cutEnabled) return;
      e.stopPropagation();
    },
    [cutEnabled],
  );

  return (
    <>
      {ar ? null : <color attach="background" args={["#070708"]} />}
      <CameraRig
        position={mode === "volley" ? VOLLEY_CAM : item.camera}
        target={mode === "volley" ? VOLLEY_LOOK : item.target}
        enabled={!session}
      />
      {session || ar ? null : <fog attach="fog" args={["#070708", mode === "volley" ? 14 : 6, mode === "volley" ? 28 : 18]} />}
      {session && !ar ? (
        <mesh userData={{ laserIgnore: true }} scale={[-1, 1, 1]}>
          <sphereGeometry args={[12, 32, 24]} />
          <meshBasicMaterial color="#243038" side={THREE.BackSide} depthWrite={false} />
        </mesh>
      ) : null}
      <GroundDebug />
      <hemisphereLight args={["#d7e4ee", "#1a1814", session ? 0.7 : 0.35]} />
      <ambientLight intensity={look === "wire" ? 0.28 : session ? 0.62 : 0.45} />
      <directionalLight
        position={[4.2, 7.5, 3.4]}
        intensity={look === "wire" ? 1.15 : 1.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-far={20}
        shadow-camera-near={0.5}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <pointLight position={[-3, 2.4, -2]} intensity={0.35} color="#9fd8c8" />
      {mode === "volley" ? <pointLight position={[0, 3.4, -8]} intensity={1.1} color="#cfe8ff" /> : null}
      <SlowMoAir />
      <BulletTimeCam />
      <FacePunchCam />
      <FaceBonk />
      <TimeSliceGhosts />

      {ar ? (
        <>
          <PhysicsBody type="fixed" position={[0, -0.5, 0]} size={[24, 1, 24]} friction={0.98} restitution={0} collide="ground" />
          <GraphPaper size={4} />
        </>
      ) : (
        <>
          <PhysicsBody type="fixed" position={[0, -0.5, 0]} size={[40, 1, 40]} friction={0.98} restitution={0} collide="ground" />
          <GraphPaper size={mode === "volley" ? 28 : 14} />
          {mode === "volley" ? <VolleyWall /> : null}
          {mode === "volley" ? <FaceCollider /> : null}
        </>
      )}

      {pieces.map((p) => (
        <PieceBody
          key={p.id}
          piece={p}
          look={look}
          cutEnabled={cutEnabled}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        />
      ))}
      {mode === "volley" ? (
        <SharePadGate>
          {pieces.map((p) =>
            p.share != null && Number.isFinite(p.share) ? <SharePad key={`share-${p.id}`} piece={p} /> : null,
          )}
        </SharePadGate>
      ) : null}

      {physicsEngine === "box3d" ? <Glue /> : null}
      <MeshGate />
      <VolleyWatch />
      <VolleyPitcher />
      <VolleyCrest />
      {mode === "static" ? <WinBounce /> : null}
      <CutFx />
      <SparkField />
      <ImpactWatch />
      <XrHud />

      {ar || mode === "volley" ? null : <ContactShadows position={[0, 0.002, 0]} opacity={0.45} scale={10} blur={2.4} far={3.5} />}

      {!session && mode !== "volley" ? (
        <AutoOrbit target={item.target} userEnabled={tool === "orbit"} speed={(1.05 + spin * 1.8) * 4} />
      ) : null}
    </>
  );
}
