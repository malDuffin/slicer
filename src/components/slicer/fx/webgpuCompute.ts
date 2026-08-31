/**
 * WebGPU compute path for spark particles.
 *
 * Three's official TSL compute (`instancedArray` + `Fn().compute`) requires a
 * WebGPURenderer. This app stays on R3F's WebGLRenderer so XR, shadows, and
 * drei keep working. Instead we run a *native* WebGPU compute pipeline beside
 * WebGL: integrate particles on the GPU, then copy 16KB back for Points.
 *
 * Falls back to null when `navigator.gpu` is missing or the adapter refuses.
 */

const WGSL = /* wgsl */ `
struct Particle {
  pos: vec3<f32>,
  life: f32,
  vel: vec3<f32>,
  size: f32,
};

struct Params {
  dt: f32,
  gravity: f32,
  time: f32,
  _pad: f32,
};

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> params: Params;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= arrayLength(&particles)) { return; }
  var p = particles[i];
  if (p.life <= 0.0) { return; }
  p.vel.y = p.vel.y + params.gravity * params.dt;
  p.pos = p.pos + p.vel * params.dt;
  p.life = p.life - params.dt;
  particles[i] = p;
}
`;

export type GpuParticle = {
  pos: [number, number, number];
  life: number;
  vel: [number, number, number];
  size: number;
};

const STRIDE = 8; // floats
const BYTES = STRIDE * 4;

export type ParticleCompute = {
  backend: "webgpu";
  count: number;
  spawn: (origin: [number, number, number], normal: [number, number, number], n: number) => void;
  step: (dt: number, time: number) => void;
  read: () => Float32Array;
  destroy: () => void;
};

type GPUDeviceLike = {
  createBuffer: (d: object) => GPUBufferLike;
  createShaderModule: (d: object) => unknown;
  createBindGroupLayout: (d: object) => unknown;
  createPipelineLayout: (d: object) => unknown;
  createComputePipeline: (d: object) => { getBindGroupLayout: (i: number) => unknown };
  createBindGroup: (d: object) => unknown;
  createCommandEncoder: () => {
    beginComputePass: () => {
      setPipeline: (p: unknown) => void;
      setBindGroup: (i: number, g: unknown) => void;
      dispatchWorkgroups: (n: number) => void;
      end: () => void;
    };
    copyBufferToBuffer: (a: GPUBufferLike, ao: number, b: GPUBufferLike, bo: number, s: number) => void;
    finish: () => unknown;
  };
  queue: {
    writeBuffer: (b: GPUBufferLike, o: number, d: BufferSource) => void;
    submit: (c: unknown[]) => void;
  };
};

type GPUBufferLike = { destroy?: () => void };

export async function createParticleCompute(count: number): Promise<ParticleCompute | null> {
  const nav = navigator as Navigator & {
    gpu?: {
      requestAdapter: () => Promise<{ requestDevice: () => Promise<GPUDeviceLike> } | null>;
    };
  };
  if (!nav.gpu) return null;

  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return null;
    const device = await adapter.requestDevice();

    const storageSize = count * BYTES;
    const particleBuf = device.createBuffer({
      size: storageSize,
      usage: 0x80 | 0x4 | 0x8, // STORAGE | COPY_SRC | COPY_DST
    });
    const paramBuf = device.createBuffer({
      size: 16,
      usage: 0x40 | 0x8, // UNIFORM | COPY_DST
    });
    const readBuf = device.createBuffer({
      size: storageSize,
      usage: 0x1 | 0x8, // MAP_READ | COPY_DST
    });

    const zeros = new Float32Array(count * STRIDE);
    device.queue.writeBuffer(particleBuf, 0, zeros);

    const module = device.createShaderModule({ code: WGSL });
    const pipeline = device.createComputePipeline({
      layout: "auto",
      compute: { module, entryPoint: "main" },
    });
    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: particleBuf } },
        { binding: 1, resource: { buffer: paramBuf } },
      ],
    });

    const cpu = new Float32Array(count * STRIDE);
    let cursor = 0;
    let mapped = false;
    let pending = false;

    const spawn: ParticleCompute["spawn"] = (origin, normal, n) => {
      const nx = normal[0];
      const ny = normal[1];
      const nz = normal[2];
      const tmp = new Float32Array(n * STRIDE);
      for (let i = 0; i < n; i++) {
        const side = Math.random() > 0.5 ? 1 : -1;
        const spread = (Math.random() - 0.5) * 1.6;
        const up = Math.random() * 1.4;
        const speed = 0.35 + Math.random() * 0.9;
        const ox = (Math.random() - 0.5) * 0.02;
        const oy = (Math.random() - 0.5) * 0.02;
        const oz = (Math.random() - 0.5) * 0.02;
        const vx = nx * side * speed + (Math.random() - 0.5) * 0.25;
        const vy = ny * side * speed + up * 0.35 + (Math.random() - 0.5) * 0.15;
        const vz = nz * side * speed + (Math.random() - 0.5) * 0.25;
        const o = i * STRIDE;
        tmp[o] = origin[0] + ox;
        tmp[o + 1] = origin[1] + oy;
        tmp[o + 2] = origin[2] + oz;
        tmp[o + 3] = 0.18 + Math.random() * 0.18;
        tmp[o + 4] = vx;
        tmp[o + 5] = vy;
        tmp[o + 6] = vz;
        tmp[o + 7] = 1.1 + Math.random() * 0.8;
      }
      const start = cursor % count;
      const first = Math.min(n, count - start);
      device.queue.writeBuffer(particleBuf, start * BYTES, tmp.subarray(0, first * STRIDE));
      if (first < n) {
        device.queue.writeBuffer(particleBuf, 0, tmp.subarray(first * STRIDE));
      }
      cursor = (start + n) % count;
    };

    const step: ParticleCompute["step"] = (dt, time) => {
      const params = new Float32Array([Math.min(dt, 0.05), -4.8, time, 0]);
      device.queue.writeBuffer(paramBuf, 0, params);
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.dispatchWorkgroups(Math.ceil(count / 64));
      pass.end();
      if (!pending && !mapped) {
        enc.copyBufferToBuffer(particleBuf, 0, readBuf, 0, storageSize);
      }
      device.queue.submit([enc.finish()]);

      if (!pending && !mapped) {
        pending = true;
        const mappedRead = readBuf as GPUBufferLike & {
          mapAsync: (mode: number) => Promise<void>;
          getMappedRange: () => ArrayBuffer;
          unmap: () => void;
        };
        mappedRead
          .mapAsync(0x0001)
          .then(() => {
            cpu.set(new Float32Array(mappedRead.getMappedRange()));
            mappedRead.unmap();
            mapped = false;
            pending = false;
          })
          .catch(() => {
            pending = false;
          });
      }
    };

    const read = () => cpu;

    const destroy = () => {
      particleBuf.destroy?.();
      paramBuf.destroy?.();
      readBuf.destroy?.();
    };

    return { backend: "webgpu", count, spawn, step, read, destroy };
  } catch (err) {
    console.warn("[fx] WebGPU compute unavailable, using shader particles", err);
    return null;
  }
}

export function probeGpuFx(): { webgpu: boolean } {
  return { webgpu: typeof navigator !== "undefined" && !!(navigator as { gpu?: unknown }).gpu };
}
