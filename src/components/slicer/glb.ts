import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uniqueVerts, hullFromGeometry } from "./clip";
import type { CustomModel } from "./objects";
import { clearPaint, setPaint } from "./paint";

const TARGET_SIZE = 1.15;
const MAX_HULLS = 28;
const MAX_BYTES = 28 * 1024 * 1024;

function parseGltf(data: ArrayBuffer | string): Promise<THREE.Group> {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.parse(
      data,
      "",
      (gltf) => resolve(gltf.scene),
      (err) => reject(err instanceof Error ? err : new Error("Could not read that GLB")),
    );
  });
}

function readColorAttr(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) {
  const r = attr.getX(i);
  const g = attr.getY(i);
  const b = attr.getZ(i);
  const scale = attr.normalized && attr.array instanceof Uint8Array ? 1 / 255 : 1;
  return [r * scale, g * scale, b * scale] as [number, number, number];
}

function dominantColor(mesh: THREE.Mesh): [number, number, number] {
  const attr = mesh.geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
  if (attr && attr.count) {
    const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
    const step = Math.max(1, Math.ceil(attr.count / 800));
    for (let i = 0; i < attr.count; i += step) {
      const [r, g, b] = readColorAttr(attr, i);
      const key = (Math.floor(r * 15) << 8) | (Math.floor(g * 15) << 4) | Math.floor(b * 15);
      const slot = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
      slot.n += 1;
      slot.r += r;
      slot.g += g;
      slot.b += b;
      bins.set(key, slot);
    }
    let best = { n: 0, r: 0.78, g: 0.76, b: 0.7 };
    for (const slot of bins.values()) if (slot.n > best.n) best = slot;
    return [best.r / best.n, best.g / best.n, best.b / best.n];
  }
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const mat of mats) {
    const c = (mat as THREE.MeshStandardMaterial | undefined)?.color;
    if (c) return [c.r, c.g, c.b];
  }
  return [0.78, 0.76, 0.7];
}

function samplePositions(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute("position");
  if (!pos || pos.count < 3) return [];
  mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld;
  const step = Math.max(1, Math.ceil(pos.count / 360));
  const out: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += step) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    out.push(v.clone());
  }
  return uniqueVerts(out, 1e-3);
}

function displayGeo(mesh: THREE.Mesh): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  const pos = src.getAttribute("position");
  if (!pos || pos.count < 3) return null;
  const g = src.clone();
  g.applyMatrix4(mesh.matrixWorld);
  const col = g.getAttribute("color") as THREE.BufferAttribute | undefined;
  if (col) {
    col.normalized = col.normalized || col.array instanceof Uint8Array;
    if ("colorSpace" in col) (col as THREE.BufferAttribute & { colorSpace?: string }).colorSpace = THREE.SRGBColorSpace;
  } else {
    const [r, g0, b] = dominantColor(mesh);
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      arr[i * 3] = r;
      arr[i * 3 + 1] = g0;
      arr[i * 3 + 2] = b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  }
  return g;
}

type MeshHull = {
  pts: THREE.Vector3[];
  color: [number, number, number];
  geo: THREE.BufferGeometry | null;
};

function collectMeshes(root: THREE.Object3D): MeshHull[] {
  const items: MeshHull[] = [];
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pts = samplePositions(mesh);
    if (pts.length < 4) return;
    items.push({ pts, color: dominantColor(mesh), geo: displayGeo(mesh) });
  });
  if (items.length <= MAX_HULLS) return items;
  return items.slice(0, MAX_HULLS);
}

export async function customFromGlb(file: File): Promise<CustomModel> {
  if (file.size > MAX_BYTES) throw new Error("File is too large (28 MB max)");
  const name = file.name.replace(/\.(glb|gltf)$/i, "") || "Upload";
  const buf = await file.arrayBuffer();
  const isJson = file.name.toLowerCase().endsWith(".gltf") || file.type.includes("json");
  return customFromGltf(name, "Uploaded GLB", isJson ? new TextDecoder().decode(buf) : buf);
}

export async function customFromGltf(name: string, hint: string, data: ArrayBuffer | string): Promise<CustomModel> {
  const scene = await parseGltf(data);
  const items = collectMeshes(scene);
  if (!items.length) throw new Error("No mesh data in that file");

  const box = new THREE.Box3();
  for (const h of items) h.pts.forEach((v) => box.expandByPoint(v));
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  const scale = TARGET_SIZE / maxDim;
  const midX = (box.min.x + box.max.x) * 0.5;
  const midZ = (box.min.z + box.max.z) * 0.5;
  const ground = box.min.y;
  const offset = new THREE.Matrix4().makeScale(scale, scale, scale);
  offset.multiply(new THREE.Matrix4().makeTranslation(-midX, -ground, -midZ));

  clearPaint();
  const hulls: Array<Array<[number, number, number]>> = [];
  const colors: Array<[number, number, number]> = [];
  const display: THREE.BufferGeometry[] = [];

  items.forEach((item, i) => {
    colors.push(item.color);
    if (item.geo) {
      item.geo.applyMatrix4(offset);
      item.geo.computeVertexNormals();
      setPaint(`src-${i}`, item.geo);
      display.push(item.geo);
      const hull = hullFromGeometry(item.geo);
      if (hull.length >= 4) {
        hulls.push(hull.map((v) => [v.x, v.y, v.z] as [number, number, number]));
        return;
      }
    }
    hulls.push(
      item.pts.map(
        (v) =>
          [((v.x - midX) * scale), ((v.y - ground) * scale), ((v.z - midZ) * scale)] as [
            number,
            number,
            number,
          ],
      ),
    );
  });

  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });

  if (display.length) {
    const merged = display.length === 1 ? display[0].clone() : mergeGeometries(display, false);
    if (merged) setPaint("src-merged", merged);
  }

  const h = size.y * scale;
  const span = Math.max(size.x, size.z) * scale;
  const dist = Math.max(1.4, h * 1.7, span * 1.8);
  return {
    name,
    hint,
    target: [0, h * 0.42, 0],
    camera: [dist * 0.72, Math.max(0.7, h * 1.05), dist],
    hulls,
    colors,
  };
}
