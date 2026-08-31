import { boxVertices } from "./clip";
import type { Piece } from "./types";
import { getPaint, setPaint } from "./paint";

export type PartSpec = {
  id: string;
  size: [number, number, number];
  position: [number, number, number];
};

export type CatalogItem = {
  id: string;
  name: string;
  hint: string;
  target: [number, number, number];
  camera: [number, number, number];
  parts: () => PartSpec[];
};

function box(id: string, size: [number, number, number], position: [number, number, number]): PartSpec {
  return { id, size, position };
}

function chair(): PartSpec[] {
  const seatY = 0.45;
  const seat = { w: 0.44, d: 0.42, t: 0.05 };
  const leg = 0.042;
  const inset = 0.035;
  const lx = seat.w / 2 - inset;
  const lz = seat.d / 2 - inset;
  const backZ = -seat.d / 2 + 0.018;
  const postW = 0.038;
  const postH = 0.52;
  const postY = seatY + seat.t / 2 + postH / 2;
  const slatW = seat.w - 0.09;
  const slatT = 0.028;

  const parts: PartSpec[] = [
    box("seat", [seat.w, seat.t, seat.d], [0, seatY, 0]),
    box("post-l", [postW, postH, postW], [-lx, postY, backZ]),
    box("post-r", [postW, postH, postW], [lx, postY, backZ]),
  ];
  [0.12, 0.24, 0.36, 0.48].forEach((dy, i) => {
    parts.push(box(`slat-${i}`, [slatW, slatT, slatT], [0, seatY + seat.t / 2 + dy, backZ]));
  });
  for (const [id, x, z] of [
    ["leg-fl", -lx, lz],
    ["leg-fr", lx, lz],
    ["leg-bl", -lx, -lz],
    ["leg-br", lx, -lz],
  ] as const) {
    parts.push(box(id, [leg, seatY - seat.t / 2, leg], [x, (seatY - seat.t / 2) / 2, z]));
  }
  const railY = 0.13;
  const railT = 0.028;
  parts.push(
    box("rail-f", [seat.w - 0.1, railT, railT], [0, railY, lz]),
    box("rail-b", [seat.w - 0.1, railT, railT], [0, railY, -lz]),
    box("rail-l", [railT, railT, seat.d - 0.1], [-lx, railY, 0]),
    box("rail-r", [railT, railT, seat.d - 0.1], [lx, railY, 0]),
  );
  return parts;
}

function table(): PartSpec[] {
  const topY = 0.74;
  const top = { w: 0.9, d: 0.54, t: 0.046 };
  const leg = 0.048;
  const lx = top.w / 2 - 0.05;
  const lz = top.d / 2 - 0.05;
  const parts: PartSpec[] = [box("top", [top.w, top.t, top.d], [0, topY, 0])];
  for (const [id, x, z] of [
    ["leg-fl", -lx, lz],
    ["leg-fr", lx, lz],
    ["leg-bl", -lx, -lz],
    ["leg-br", lx, -lz],
  ] as const) {
    parts.push(box(id, [leg, topY - top.t / 2, leg], [x, (topY - top.t / 2) / 2, z]));
  }
  const apronY = topY - top.t / 2 - 0.035;
  parts.push(
    box("apron-f", [top.w - 0.14, 0.05, 0.03], [0, apronY, lz]),
    box("apron-b", [top.w - 0.14, 0.05, 0.03], [0, apronY, -lz]),
    box("apron-l", [0.03, 0.05, top.d - 0.14], [-lx, apronY, 0]),
    box("apron-r", [0.03, 0.05, top.d - 0.14], [lx, apronY, 0]),
  );
  return parts;
}

function crate(): PartSpec[] {
  const s = 0.42;
  const t = 0.032;
  const h = 0.38;
  const parts: PartSpec[] = [];
  // floor slats
  for (let i = 0; i < 4; i++) {
    const z = -s / 2 + 0.05 + i * ((s - 0.1) / 3);
    parts.push(box(`floor-${i}`, [s - 0.04, t, 0.07], [0, t / 2, z]));
  }
  const post = 0.036;
  const inset = s / 2 - post / 2;
  for (const [id, x, z] of [
    ["c-fl", -inset, inset],
    ["c-fr", inset, inset],
    ["c-bl", -inset, -inset],
    ["c-br", inset, -inset],
  ] as const) {
    parts.push(box(id, [post, h, post], [x, h / 2, z]));
  }
  const railY = [0.1, 0.22, 0.34];
  railY.forEach((y, i) => {
    parts.push(
      box(`rf-${i}`, [s - 0.08, 0.028, 0.028], [0, y, inset]),
      box(`rb-${i}`, [s - 0.08, 0.028, 0.028], [0, y, -inset]),
      box(`rl-${i}`, [0.028, 0.028, s - 0.08], [-inset, y, 0]),
      box(`rr-${i}`, [0.028, 0.028, s - 0.08], [inset, y, 0]),
    );
  });
  return parts;
}

function column(): PartSpec[] {
  const parts: PartSpec[] = [];
  const base = 0.36;
  parts.push(box("plinth", [base, 0.1, base], [0, 0.05, 0]));
  const drums = 4;
  const d = 0.26;
  const dh = 0.22;
  for (let i = 0; i < drums; i++) {
    parts.push(box(`drum-${i}`, [d, dh, d], [0, 0.1 + dh / 2 + i * dh, 0]));
  }
  parts.push(box("cap", [0.32, 0.08, 0.32], [0, 0.1 + drums * dh + 0.04, 0]));
  return parts;
}

function bottle(): PartSpec[] {
  return [
    box("heel", [0.16, 0.04, 0.16], [0, 0.02, 0]),
    box("body-lo", [0.2, 0.22, 0.2], [0, 0.15, 0]),
    box("body-hi", [0.18, 0.2, 0.18], [0, 0.36, 0]),
    box("shoulder", [0.14, 0.08, 0.14], [0, 0.5, 0]),
    box("neck", [0.07, 0.16, 0.07], [0, 0.62, 0]),
    box("lip", [0.085, 0.035, 0.085], [0, 0.717, 0]),
    box("cork", [0.055, 0.05, 0.055], [0, 0.76, 0]),
  ];
}

function stairs(): PartSpec[] {
  const parts: PartSpec[] = [];
  const w = 0.7;
  const rise = 0.14;
  const run = 0.2;
  for (let i = 0; i < 5; i++) {
    parts.push(box(`tread-${i}`, [w, 0.04, run], [0, rise * (i + 1) - 0.02, -i * run]));
    parts.push(box(`riser-${i}`, [w, rise - 0.02, 0.035], [0, rise * i + (rise - 0.02) / 2, -i * run + run / 2 - 0.02]));
  }
  return parts;
}

function block(): PartSpec[] {
  return [box("block", [0.55, 0.55, 0.55], [0, 0.275, 0])];
}

function bench(): PartSpec[] {
  const topY = 0.42;
  const top = { w: 1.05, d: 0.32, t: 0.045 };
  const leg = 0.05;
  const lx = top.w / 2 - 0.08;
  const parts: PartSpec[] = [box("seat", [top.w, top.t, top.d], [0, topY, 0])];
  for (const [id, x] of [
    ["leg-l", -lx],
    ["leg-r", lx],
  ] as const) {
    parts.push(box(`${id}-f`, [leg, topY, 0.04], [x, topY / 2, 0.1]));
    parts.push(box(`${id}-b`, [leg, topY, 0.04], [x, topY / 2, -0.1]));
    parts.push(box(`${id}-rail`, [0.04, 0.04, 0.22], [x, 0.14, 0]));
  }
  parts.push(box("stretcher", [top.w - 0.2, 0.035, 0.035], [0, 0.14, 0]));
  return parts;
}

function plank(): PartSpec[] {
  return [box("plank", [1.15, 0.08, 0.22], [0, 0.04, 0])];
}

function stool(): PartSpec[] {
  const y = 0.4;
  const s = 0.36;
  const leg = 0.045;
  const i = s / 2 - 0.05;
  return [
    box("seat", [s, 0.05, s], [0, y, 0]),
    box("leg-fl", [leg, y, leg], [-i, y / 2, i]),
    box("leg-fr", [leg, y, leg], [i, y / 2, i]),
    box("leg-bl", [leg, y, leg], [-i, y / 2, -i]),
    box("leg-br", [leg, y, leg], [i, y / 2, -i]),
  ];
}

function twin(): PartSpec[] {
  return [
    box("a", [0.32, 0.4, 0.32], [-0.28, 0.2, 0]),
    box("b", [0.32, 0.4, 0.32], [0.28, 0.2, 0]),
  ];
}

function tower(): PartSpec[] {
  return [
    box("b0", [0.34, 0.16, 0.34], [0, 0.08, 0]),
    box("b1", [0.28, 0.2, 0.28], [0, 0.26, 0]),
    box("b2", [0.22, 0.2, 0.22], [0, 0.46, 0]),
    box("b3", [0.16, 0.18, 0.16], [0, 0.65, 0]),
    box("b4", [0.22, 0.1, 0.22], [0, 0.79, 0]),
  ];
}

function lamp(): PartSpec[] {
  return [
    box("base", [0.26, 0.08, 0.26], [0, 0.04, 0]),
    box("stem", [0.06, 0.5, 0.06], [0, 0.33, 0]),
    box("shade", [0.3, 0.14, 0.3], [0, 0.64, 0]),
  ];
}

function frame(): PartSpec[] {
  return [
    box("top", [0.62, 0.06, 0.06], [0, 0.62, 0]),
    box("bot", [0.62, 0.06, 0.06], [0, 0.16, 0]),
    box("left", [0.06, 0.52, 0.06], [-0.28, 0.39, 0]),
    box("right", [0.06, 0.52, 0.06], [0.28, 0.39, 0]),
  ];
}

function needle(): PartSpec[] {
  return [
    box("foot", [0.2, 0.06, 0.2], [0, 0.03, 0]),
    box("shaft", [0.07, 1.05, 0.07], [0, 0.58, 0]),
  ];
}

export const CATALOG: CatalogItem[] = [
  { id: "chair", name: "Chair", hint: "Ladder-back", target: [0, 0.55, 0], camera: [1.85, 1.45, 2.35], parts: chair },
  { id: "table", name: "Table", hint: "Four-leg", target: [0, 0.5, 0], camera: [2.1, 1.55, 2.2], parts: table },
  { id: "crate", name: "Crate", hint: "Slatted", target: [0, 0.22, 0], camera: [1.2, 0.95, 1.35], parts: crate },
  { id: "bench", name: "Bench", hint: "Park", target: [0, 0.28, 0], camera: [1.7, 1.15, 1.6], parts: bench },
  { id: "column", name: "Column", hint: "Stacked drums", target: [0, 0.55, 0], camera: [1.7, 1.4, 1.9], parts: column },
  { id: "bottle", name: "Bottle", hint: "Glass", target: [0, 0.4, 0], camera: [0.95, 0.85, 1.15], parts: bottle },
  { id: "stairs", name: "Stairs", hint: "Five treads", target: [0, 0.35, -0.3], camera: [1.8, 1.35, 1.7], parts: stairs },
  { id: "block", name: "Block", hint: "Solid cube", target: [0, 0.28, 0], camera: [1.2, 1.0, 1.4], parts: block },
  { id: "plank", name: "Plank", hint: "Board", target: [0, 0.12, 0], camera: [1.4, 0.8, 1.3], parts: plank },
  { id: "stool", name: "Stool", hint: "Four-leg", target: [0, 0.28, 0], camera: [1.35, 1.0, 1.4], parts: stool },
  { id: "twin", name: "Twins", hint: "Two blocks", target: [0, 0.22, 0], camera: [1.4, 1.0, 1.5], parts: twin },
  { id: "tower", name: "Tower", hint: "Stacked", target: [0, 0.45, 0], camera: [1.45, 1.25, 1.6], parts: tower },
  { id: "lamp", name: "Lamp", hint: "Stem", target: [0, 0.35, 0], camera: [1.15, 0.95, 1.25], parts: lamp },
  { id: "frame", name: "Frame", hint: "Picture", target: [0, 0.4, 0], camera: [1.2, 0.95, 1.3], parts: frame },
  { id: "needle", name: "Needle", hint: "Thin", target: [0, 0.5, 0], camera: [1.2, 1.15, 1.4], parts: needle },
];

export const UPLOAD_ID = "upload";

export type CustomModel = {
  name: string;
  hint: string;
  target: [number, number, number];
  camera: [number, number, number];
  hulls: Array<Array<[number, number, number]>>;
  colors?: Array<[number, number, number]>;
};

export function catalogItem(id: string, custom?: CustomModel | null): CatalogItem {
  if (id === UPLOAD_ID && custom) {
    return {
      id: UPLOAD_ID,
      name: custom.name,
      hint: custom.hint,
      target: custom.target,
      camera: custom.camera,
      parts: () => [],
    };
  }
  return CATALOG.find((c) => c.id === id) ?? CATALOG[0];
}

export function piecesFromCustom(custom: CustomModel, unified = false): Piece[] {
  const parts = custom.hulls.map((verts, i) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const [x, y, z] of verts) {
      cx += x;
      cy += y;
      cz += z;
    }
    const n = Math.max(1, verts.length);
    cx /= n;
    cy /= n;
    cz /= n;
    const id = `glb-${i}`;
    const src = getPaint(`src-${i}`);
    if (src) {
      const local = src.clone();
      local.translate(-cx, -cy, -cz);
      setPaint(id, local);
    }
    return {
      id,
      verts: verts.map(([x, y, z]) => [x - cx, y - cy, z - cz] as [number, number, number]),
      position: [cx, cy, cz] as [number, number, number],
      quaternion: [0, 0, 0, 1] as [number, number, number, number],
      fixed: true,
      glued: true,
      generation: 0,
      color: custom.colors?.[i],
    };
  });
  if (!unified) return parts;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  let n = 0;
  for (const p of parts) {
    for (const [x, y, z] of p.verts) {
      cx += x + p.position[0];
      cy += y + p.position[1];
      cz += z + p.position[2];
      n += 1;
    }
  }
  if (!n) return [];
  cx /= n;
  cy /= n;
  cz /= n;
  const hulls = parts.map((p) =>
    p.verts.map(([x, y, z]) => [x + p.position[0] - cx, y + p.position[1] - cy, z + p.position[2] - cz] as [number, number, number]),
  );
  const color = averageColors(parts.map((p) => p.color));
  const id = `${custom.name}-solid`;
  const merged = getPaint("src-merged");
  if (merged) {
    const local = merged.clone();
    local.translate(-cx, -cy, -cz);
    setPaint(id, local);
  }
  return [
    {
      id,
      verts: hulls.flat(),
      hulls,
      position: [cx, cy, cz],
      quaternion: [0, 0, 0, 1],
      fixed: true,
      glued: true,
      generation: 0,
      color,
    },
  ];
}

function averageColors(cols: Array<[number, number, number] | undefined>): [number, number, number] | undefined {
  const live = cols.filter((c): c is [number, number, number] => !!c);
  if (!live.length) return undefined;
  const acc = [0, 0, 0];
  for (const c of live) {
    acc[0] += c[0];
    acc[1] += c[1];
    acc[2] += c[2];
  }
  const n = live.length;
  return [acc[0] / n, acc[1] / n, acc[2] / n];
}

export function piecesForObject(id: string, unified: boolean, custom: CustomModel | null): Piece[] {
  if (id === UPLOAD_ID && custom) return piecesFromCustom(custom, unified);
  return piecesFromItem(catalogItem(id), unified);
}

export function piecesFromItem(item: CatalogItem, unified = false): Piece[] {
  const parts = item.parts();
  if (!unified) {
    return parts.map((p) => ({
      id: p.id,
      verts: boxVertices(p.size[0], p.size[1], p.size[2]).map((v) => [v.x, v.y, v.z] as [number, number, number]),
      position: p.position,
      quaternion: [0, 0, 0, 1] as [number, number, number, number],
      fixed: true,
      glued: true,
      generation: 0,
    }));
  }

  const hullsWorld: Array<Array<[number, number, number]>> = [];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let n = 0;
  for (const p of parts) {
    const hull: Array<[number, number, number]> = [];
    for (const v of boxVertices(p.size[0], p.size[1], p.size[2])) {
      const x = v.x + p.position[0];
      const y = v.y + p.position[1];
      const z = v.z + p.position[2];
      hull.push([x, y, z]);
      cx += x;
      cy += y;
      cz += z;
      n += 1;
    }
    hullsWorld.push(hull);
  }
  if (n === 0) return [];
  cx /= n;
  cy /= n;
  cz /= n;
  const hulls = hullsWorld.map((h) => h.map(([x, y, z]) => [x - cx, y - cy, z - cz] as [number, number, number]));
  return [
    {
      id: `${item.id}-solid`,
      verts: hulls.flat(),
      hulls,
      position: [cx, cy, cz],
      quaternion: [0, 0, 0, 1],
      fixed: true,
      glued: true,
      generation: 0,
    },
  ];
}
