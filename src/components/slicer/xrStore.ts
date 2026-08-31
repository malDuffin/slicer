import { createXRStore } from "@react-three/xr";
import { CustomXRController, CustomXRHand } from "./HandBlade";

export const xrStore = createXRStore({
  hand: CustomXRHand,
  controller: CustomXRController,
  // optionalFeatures only — do not require AR-only spaces (unbounded breaks VR)
  handTracking: true,
  anchors: false,
  meshDetection: false,
  planeDetection: false,
  hitTest: false,
  layers: false,
  depthSensing: false,
  bodyTracking: false,
  offerSession: false,
  foveation: 0.5,
});
