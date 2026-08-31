import { customFromGltf } from "./glb";
import type { CustomModel } from "./objects";

const API = "https://polyfork.dev/api";
const CDN = "https://polyfork.dev/c/7c287a093a115b9f75962284acd05632b4e1c57e/";
const KEY = "pf_faeb7dbb3cb40189a86977b7ab0bf35e1deb799e";

type Knob = {
  type?: string;
  default?: unknown;
  options?: unknown[];
  values?: unknown[];
  min?: number;
  max?: number;
  step?: number;
};

type AssetRow = {
  id: string;
  title: string;
  class?: string;
  triangles?: number;
  remixable?: boolean;
};

async function getJson(url: string, auth = false): Promise<unknown> {
  const res = await fetch(url, auth ? { headers: { Authorization: `Bearer ${KEY}` } } : undefined);
  if (!res.ok) throw new Error(`Polyfork ${res.status}`);
  return res.json();
}

async function getBuf(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Polyfork file ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength < 64) throw new Error("empty glb");
  return buf;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomizeKnobs(schema: Record<string, Knob>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, knob] of Object.entries(schema)) {
    const type = knob.type ?? "";
    const opts = (knob.options ?? knob.values ?? []).filter((v) => v !== undefined);
    if (type === "choice" && opts.length) {
      out[key] = pick(opts);
    } else if (type === "toggle") {
      out[key] = Math.random() < 0.5;
    } else if (type === "range") {
      const min = Number(knob.min ?? 0);
      const max = Number(knob.max ?? 1);
      const step = Number(knob.step ?? 0.05) || 0.05;
      const n = Math.round((min + Math.random() * (max - min)) / step) * step;
      out[key] = Number(Math.min(max, Math.max(min, n)).toFixed(4));
    } else if (type === "color") {
      const hex = Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, "0");
      out[key] = `#${hex}`;
    }
  }
  return out;
}

function geometryParams(schema: Record<string, Knob>, knobs: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(knobs)) {
    if ((schema[key]?.type ?? "") === "color") continue;
    out[key] = value;
  }
  return out;
}

async function pickAsset(): Promise<AssetRow> {
  const first = (await getJson(`${API}/assets?fields=compact&per_page=1&max_triangles=8000`, true)) as {
    total: number;
  };
  const total = Math.max(1, first.total ?? 1);
  const per = 50;
  const pages = Math.max(1, Math.ceil(total / per));
  const page = 1 + Math.floor(Math.random() * pages);
  const list = (await getJson(
    `${API}/assets?fields=compact&per_page=${per}&page=${page}&max_triangles=8000`,
    true,
  )) as {
    assets: AssetRow[];
  };
  const pool = (list.assets ?? []).filter((a) => {
    const kind = (a.class ?? "").toLowerCase();
    if (kind === "terrain" || kind === "ultra") return false;
    if (kind.includes("plane") || kind.includes("decal") || kind.includes("image") || kind.includes("sign")) return false;
    const title = (a.title ?? "").toLowerCase();
    if (/\b(sign|plaque|card|paper|poster|flag|banner|plate|disc|disk|sheet|panel|tile)\b/.test(title)) return false;
    return true;
  });
  if (!pool.length) throw new Error("Polyfork catalog is empty");
  return pick(pool);
}

async function loadParams(id: string): Promise<Record<string, Knob>> {
  try {
    const data = (await getJson(`https://polyfork.dev/cdn/${id}-params.json`)) as {
      params?: Record<string, Knob>;
    } & Record<string, Knob>;
    return data.params ?? data;
  } catch {
    return {};
  }
}

export async function randomPolyforkModel(onNote?: (text: string) => void): Promise<CustomModel> {
  const note = onNote ?? (() => undefined);
  note("catalog  listing Polyfork assets");
  const asset = await pickAsset();
  note(`pick    ${asset.title}`);
  note("params  loading knobs");
  const schema = await loadParams(asset.id);
  const knobs = randomizeKnobs(schema);
  const nOpts = Object.keys(knobs).length;
  note(nOpts ? `knobs   ${nOpts} randomized` : "knobs   none");
  const geo = geometryParams(schema, knobs);
  const q = Object.keys(geo).length ? `?p=${encodeURIComponent(JSON.stringify(geo))}` : "";
  const urls = [`${CDN}${asset.id}-remix.glb${q}`, `${CDN}${asset.id}.glb`, `https://polyfork.dev/cdn/${asset.id}.glb`];
  let buf: ArrayBuffer | null = null;
  let last = "Could not download Polyfork model";
  for (const url of urls) {
    note(`fetch   ${url.includes("remix") ? "remix glb" : "source glb"}`);
    try {
      buf = await getBuf(url);
      note(`glb     ${(buf.byteLength / 1024).toFixed(0)} kb`);
      break;
    } catch (err) {
      last = err instanceof Error ? err.message : last;
    }
  }
  if (!buf) throw new Error(last);
  note("mesh    parse + weld hulls");
  return customFromGltf(asset.title, nOpts ? `Polyfork · ${nOpts} random knobs` : "Polyfork", buf);
}
