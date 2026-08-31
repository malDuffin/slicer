import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { XR, XROrigin, PointerEvents, noEvents } from "@react-three/xr";
import { Scene } from "./Scene";
import { Overlay } from "./Overlay";
import { xrStore } from "./xrStore";
import { PointerSlicer } from "./PointerSlicer";
import { HandBlade } from "./HandBlade";
import { CutTrailOverlay } from "./fx/CutTrailOverlay";
import { SlowMoOverlay } from "./fx/SlowMoOverlay";
import { useSlicer } from "./store";
import { catalogItem } from "./objects";
import { PhysicsWorld } from "./physics/World";
import { XrAlign } from "./XrAlign";

export function SlicerApp() {
  const tool = useSlicer((s) => s.tool);
  const objectId = useSlicer((s) => s.objectId);
  const custom = useSlicer((s) => s.custom);
  const cam = catalogItem(objectId, custom).camera;
  const physicsEngine = useSlicer((s) => s.physicsEngine);

  return (
    <div
      className={`relative h-dvh w-full overflow-hidden bg-bg touch-none select-none ${
        tool === "cut" ? "cursor-crosshair" : "cursor-grab"
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Overlay />
      <SlowMoOverlay />
      <CutTrailOverlay />
      <Canvas
        events={noEvents}
        shadows
        dpr={1}
        camera={{ position: cam, fov: 42, near: 0.05, far: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.xr.enabled = true;
          gl.xr.setReferenceSpaceType("local-floor");
          gl.setClearColor("#243038", 1);
          gl.domElement.addEventListener("contextmenu", (ev) => ev.preventDefault());
        }}
      >
        <XR store={xrStore}>
          <PointerEvents />
          <XROrigin position={[0, 0, 0.95]} />
          <XrAlign />
          <Suspense fallback={null}>
            <PhysicsWorld key={physicsEngine} gravity={[0, -9.81, 0]}>
              <Scene />
              <HandBlade />
            </PhysicsWorld>
          </Suspense>
          <PointerSlicer />
        </XR>
      </Canvas>
    </div>
  );
}
