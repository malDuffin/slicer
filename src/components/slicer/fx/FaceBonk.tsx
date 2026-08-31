import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import { useSlicer } from "../store";
import { getPieceBody } from "../registry";
import { useFx } from "./store";
import { playBonk } from "../audio";
import { VOLLEY_CAM, VOLLEY_FACE, VOLLEY_WALL_T, VOLLEY_WALL_Z } from "../volley";
import { PhysicsBody } from "../physics/Body";
import { slowAmount } from "../simTime";

export function FaceCollider() {
  const mode = useSlicer((s) => s.mode);
  if (mode !== "volley") return null;
  return (
    <PhysicsBody
      type="fixed"
      position={VOLLEY_FACE}
      size={[0.32, 0.38, 0.24]}
      friction={0.15}
      restitution={0.62}
    />
  );
}

export function FaceBonk() {
  const mode = useSlicer((s) => s.mode);
  const report = useSlicer((s) => s.splitReport);
  const pieces = useSlicer((s) => s.pieces);
  const shot = useSlicer((s) => s.volleyShot);
  const hit = useRef(false);

  useFrame(() => {
    if (mode !== "volley") {
      hit.current = false;
      return;
    }
    if (report || !shot?.fired || pieces.length !== 1) return;
    if (hit.current) return;
    const body = getPieceBody(pieces[0].id);
    if (!body) return;
    const p = body.position();
    const v = body.linvel();
    if (!Number.isFinite(p[2]) || v[2] < 0.15) return;
    const dx = p[0] - VOLLEY_FACE[0];
    const dy = p[1] - VOLLEY_FACE[1];
    const dz = p[2] - VOLLEY_FACE[2];
    const dist = Math.hypot(dx, dy, dz);
    if (p[2] < -1.15 || dist > 0.72) return;
    hit.current = true;
    body.setLinvel([-v[0] * 0.2, Math.abs(v[1]) * 0.25 + 0.9, -Math.abs(v[2]) * 0.55 - 1.8]);
    body.setAngvel([(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6]);
    useFx.getState().impact(VOLLEY_FACE, [0, 0.2, -1], 2.1);
    useFx.getState().punchFace();
    playBonk();
    useSlicer.getState().faceVolley();
  });

  return null;
}

const _rest = new THREE.Vector3();

export function FacePunchCam() {
  const { camera } = useThree();
  const session = useXR((s) => s.session);
  const mode = useSlicer((s) => s.mode);
  const punchAt = useFx((s) => s.facePunchAt);

  useFrame(() => {
    if (session || mode !== "volley") return;
    if (!punchAt) return;
    const age = performance.now() - punchAt;
    if (age > 420) return;
    const k = 1 - age / 420;
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.x += Math.sin(age * 0.09) * 0.11 * k;
    cam.position.y += Math.cos(age * 0.11) * 0.07 * k;
    cam.position.z += 0.09 * k;
    const zMin = VOLLEY_WALL_Z + VOLLEY_WALL_T * 0.5 + 0.75;
    if (cam.position.z < zMin) cam.position.z = zMin;
    if (slowAmount() < 0.05) {
      _rest.set(...VOLLEY_CAM);
      cam.lookAt(0, 1.45, -8);
    }
  });

  return null;
}
