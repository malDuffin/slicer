import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import * as THREE from "three";
import { useSlicer } from "./store";

const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();

/** Keep the player in front of the object and apply floor lift. */
export function XrAlign() {
  const origin = useXR((s) => s.origin);
  const session = useXR((s) => s.session);
  const lift = useSlicer((s) => s.xrFloorLift);
  const aimed = useRef(false);
  const frames = useRef(0);
  const xz = useRef({ x: 0, z: 0.95 });

  useEffect(() => {
    aimed.current = false;
    frames.current = 0;
    xz.current = { x: 0, z: 0.95 };
  }, [session]);

  useFrame(({ camera }) => {
    if (!session || !origin) return;
    frames.current += 1;

    if (!aimed.current && frames.current > 16) {
      camera.getWorldPosition(_pos);
      camera.getWorldDirection(_dir);
      _dir.y = 0;
      if (_dir.lengthSq() > 1e-6) {
        _dir.normalize();
        xz.current = { x: -_dir.x * 0.95, z: -_dir.z * 0.95 };
        aimed.current = true;
      }
    }

    origin.position.set(xz.current.x, -lift, xz.current.z);
  });

  return null;
}
