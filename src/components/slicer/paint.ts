import * as THREE from "three";

const geos = new Map<string, THREE.BufferGeometry>();
const cuts = new Map<string, THREE.BufferGeometry>();

export function setPaint(id: string, geo: THREE.BufferGeometry | null) {
  const prev = geos.get(id);
  if (prev && prev !== geo) prev.dispose();
  if (geo) geos.set(id, geo);
  else geos.delete(id);
}

export function getPaint(id: string) {
  return geos.get(id);
}

export function setCutGlow(id: string, geo: THREE.BufferGeometry | null) {
  const prev = cuts.get(id);
  if (prev && prev !== geo) prev.dispose();
  if (geo) cuts.set(id, geo);
  else cuts.delete(id);
}

export function getCutGlow(id: string) {
  return cuts.get(id);
}

export function clearPaint() {
  for (const g of geos.values()) g.dispose();
  for (const g of cuts.values()) g.dispose();
  geos.clear();
  cuts.clear();
}
