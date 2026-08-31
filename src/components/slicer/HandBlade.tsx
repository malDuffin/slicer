import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { DefaultXRController, DefaultXRHand, XRSpace, useXRInputSourceStateContext } from "@react-three/xr";
import * as THREE from "three";
import { LaserBeam } from "./HandLaser";
import { LaserSword } from "./HandSword";
import { useSlicer } from "./store";
import { unlockAudio, setLaserHum } from "./audio";

const _tip = new THREE.Vector3();
const _prox = new THREE.Vector3();
const _midTip = new THREE.Vector3();
const _midMcp = new THREE.Vector3();
const _ringTip = new THREE.Vector3();
const _ringMcp = new THREE.Vector3();
const _pinkyTip = new THREE.Vector3();
const _pinkyMcp = new THREE.Vector3();

const INDEX_ON = 0.072;
const INDEX_OFF = 0.052;
const OTHER_MAX = 0.06;

declare global {
  interface Window {
    __laser?: { left: boolean; right: boolean };
  }
}

function setLaserDebug(hand: XRHandedness, on: boolean) {
  if (typeof window === "undefined") return;
  const cur = window.__laser ?? { left: false, right: false };
  if (hand === "left") cur.left = on;
  if (hand === "right") cur.right = on;
  window.__laser = cur;
}

function Joint({
  space,
  objectRef,
}: {
  space: string;
  objectRef: React.RefObject<THREE.Object3D | null>;
}) {
  return <XRSpace ref={objectRef} space={space as never} />;
}

function useHum(on: boolean) {
  useEffect(() => {
    if (!on) return;
    unlockAudio();
    setLaserHum(true);
    return () => setLaserHum(false);
  }, [on]);
}

function FingerTools() {
  const weapon = useSlicer((s) => s.xrWeapon);
  const source = useXRInputSourceStateContext("hand");
  const hand = source.inputSource.handedness;
  const indexTip = useRef<THREE.Object3D>(null);
  const indexProx = useRef<THREE.Object3D>(null);
  const midTip = useRef<THREE.Object3D>(null);
  const midMcp = useRef<THREE.Object3D>(null);
  const ringTip = useRef<THREE.Object3D>(null);
  const ringMcp = useRef<THREE.Object3D>(null);
  const pinkyTip = useRef<THREE.Object3D>(null);
  const pinkyMcp = useRef<THREE.Object3D>(null);
  const fallbackRay = useRef<THREE.Object3D>(null);

  const origin = useRef(new THREE.Vector3());
  const dir = useRef(new THREE.Vector3(0, 0, -1));
  const [hot, setHot] = useState(false);
  const [ready, setReady] = useState(false);
  const onRef = useRef(false);
  useHum(weapon === "point" && hot);

  useFrame(() => {
    if (weapon === "sword") return;

    const tip = indexTip.current;
    const prox = indexProx.current;
    if (!tip || !prox) {
      if (fallbackRay.current) {
        if (!ready) setReady(true);
        fallbackRay.current.getWorldPosition(origin.current);
        fallbackRay.current.getWorldDirection(dir.current);
        dir.current.negate();
        if (dir.current.lengthSq() < 1e-8) dir.current.set(0, 0, -1);
        else dir.current.normalize();
      }
      return;
    }
    if (!ready) setReady(true);
    tip.getWorldPosition(_tip);
    prox.getWorldPosition(_prox);
    const indexLen = _tip.distanceTo(_prox);

    let othersBent = true;
    if (midTip.current && midMcp.current) {
      midTip.current.getWorldPosition(_midTip);
      midMcp.current.getWorldPosition(_midMcp);
      if (_midTip.distanceTo(_midMcp) > OTHER_MAX) othersBent = false;
    }
    if (ringTip.current && ringMcp.current) {
      ringTip.current.getWorldPosition(_ringTip);
      ringMcp.current.getWorldPosition(_ringMcp);
      if (_ringTip.distanceTo(_ringMcp) > OTHER_MAX) othersBent = false;
    }
    if (pinkyTip.current && pinkyMcp.current) {
      pinkyTip.current.getWorldPosition(_pinkyTip);
      pinkyMcp.current.getWorldPosition(_pinkyMcp);
      if (_pinkyTip.distanceTo(_pinkyMcp) > OTHER_MAX) othersBent = false;
    }

    const pointing = othersBent && indexLen > (onRef.current ? INDEX_OFF : INDEX_ON);
    if (pointing !== onRef.current) {
      onRef.current = pointing;
      setHot(pointing);
      setLaserDebug(hand, pointing);
    }

    origin.current.copy(_tip);
    dir.current.copy(_tip).sub(_prox);
    if (dir.current.lengthSq() < 1e-8) dir.current.set(0, 0, -1);
    else dir.current.normalize();
  });

  return (
    <>
      <Joint space="index-finger-tip" objectRef={indexTip} />
      <Joint space="index-finger-phalanx-proximal" objectRef={indexProx} />
      <Joint space="middle-finger-tip" objectRef={midTip} />
      <Joint space="middle-finger-metacarpal" objectRef={midMcp} />
      <Joint space="ring-finger-tip" objectRef={ringTip} />
      <Joint space="ring-finger-metacarpal" objectRef={ringMcp} />
      <Joint space="pinky-finger-tip" objectRef={pinkyTip} />
      <Joint space="pinky-finger-metacarpal" objectRef={pinkyMcp} />
      <XRSpace ref={fallbackRay} space="target-ray-space" />
      {weapon === "sword" ? (
        <XRSpace space="wrist">
          {/* Wrist +Y goes toward the fingers. Sit the hilt in the palm, blade out the knuckles. */}
          <group position={[0, 0.09, 0]}>
            <LaserSword />
          </group>
        </XRSpace>
      ) : (
        <LaserBeam origin={origin.current} dir={dir.current} ready={ready} hot={hot} />
      )}
    </>
  );
}

function ControllerTools() {
  const weapon = useSlicer((s) => s.xrWeapon);
  const source = useXRInputSourceStateContext("controller");
  const hand = source.inputSource.handedness;
  const ray = useRef<THREE.Object3D>(null);
  const origin = useRef(new THREE.Vector3());
  const dir = useRef(new THREE.Vector3(0, 0, -1));
  const [hot, setHot] = useState(false);
  const [ready, setReady] = useState(false);
  const onRef = useRef(false);
  useHum(weapon === "point" && hot);

  useFrame(() => {
    if (weapon === "sword") return;
    const trigger = source.gamepad["xr-standard-trigger"];
    const pressed = (trigger?.button ?? 0) > 0.55 || trigger?.state === "pressed";
    if (pressed !== onRef.current) {
      onRef.current = pressed;
      setHot(pressed);
      setLaserDebug(hand, pressed);
    }
    if (!ray.current) return;
    if (!ready) setReady(true);
    ray.current.getWorldPosition(origin.current);
    ray.current.getWorldDirection(dir.current);
    dir.current.negate();
    if (dir.current.lengthSq() < 1e-8) dir.current.set(0, 0, -1);
    else dir.current.normalize();
  });

  return (
    <>
      <XRSpace ref={ray} space="target-ray-space" />
      {weapon === "sword" ? (
        <XRSpace space="grip-space">
          <group position={[0, 0.06, 0]}>
            <LaserSword />
          </group>
        </XRSpace>
      ) : (
        <LaserBeam origin={origin.current} dir={dir.current} ready={ready} hot={hot} />
      )}
    </>
  );
}

export function CustomXRHand() {
  return (
    <>
      <DefaultXRHand rayPointer={{ rayModel: false }} />
      <FingerTools />
    </>
  );
}

export function CustomXRController() {
  return (
    <>
      <DefaultXRController rayPointer={{ rayModel: false }} />
      <ControllerTools />
    </>
  );
}

export function HandBlade() {
  return null;
}
