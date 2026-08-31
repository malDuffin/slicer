let ctx: AudioContext | null = null;

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

export function unlockAudio() {
  const c = getAudioContext();
  if (c && c.state === "suspended") void c.resume();
  void import("./music").then((m) => {
    if (m.isMusicWanted() && !m.isMusicRunning()) m.startMusic();
  });
}

export function playSlice() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(420, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.14);
  filter.type = "highpass";
  filter.frequency.value = 180;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.2);

  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, c.sampleRate * 0.08, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const ng = c.createGain();
  ng.gain.value = 0.045;
  noise.connect(ng);
  ng.connect(c.destination);
  noise.start(t);
}

export function playImpact(power = 1) {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const p = Math.min(2, Math.max(0.4, power));
  playThud();
  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.16), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 420 + p * 280;
  filter.Q.value = 0.7;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.07 * p, t + 0.01);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  noise.connect(filter);
  filter.connect(ng);
  ng.connect(c.destination);
  noise.start(t);
  noise.stop(t + 0.18);
}

export function playRealtime() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(70, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.18);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(280, t);
  filter.frequency.exponentialRampToValueAtTime(2400, t + 0.16);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.3);

  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.22), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.06, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  const nf = c.createBiquadFilter();
  nf.type = "highpass";
  nf.frequency.value = 900;
  noise.connect(nf);
  nf.connect(ng);
  ng.connect(c.destination);
  noise.start(t);
  noise.stop(t + 0.22);
}

export function playSlowMo() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  osc.type = "sine";
  osc.frequency.setValueAtTime(240, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.55);
  filter.type = "lowpass";
  filter.frequency.value = 520;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.65);

  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.4), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const ng = c.createGain();
  const nf = c.createBiquadFilter();
  nf.type = "lowpass";
  nf.frequency.value = 280;
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  noise.connect(nf);
  nf.connect(ng);
  ng.connect(c.destination);
  noise.start(t);
  noise.stop(t + 0.42);
}

export function playBonk() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const slap = c.createOscillator();
  slap.type = "triangle";
  slap.frequency.setValueAtTime(220, t);
  slap.frequency.exponentialRampToValueAtTime(70, t + 0.16);
  const sg = c.createGain();
  sg.gain.setValueAtTime(0.0001, t);
  sg.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
  sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  slap.connect(sg);
  sg.connect(c.destination);
  slap.start(t);
  slap.stop(t + 0.24);

  const boing = c.createOscillator();
  boing.type = "sine";
  boing.frequency.setValueAtTime(380, t);
  boing.frequency.exponentialRampToValueAtTime(140, t + 0.28);
  const bg = c.createGain();
  bg.gain.setValueAtTime(0.0001, t);
  bg.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  boing.connect(bg);
  bg.connect(c.destination);
  boing.start(t);
  boing.stop(t + 0.34);

  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.12), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.07, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  noise.connect(ng);
  ng.connect(c.destination);
  noise.start(t);
  noise.stop(t + 0.12);
}

export function playThud() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(70, t);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

let hum: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
let humUsers = 0;

export function setLaserHum(on: boolean) {
  const c = getAudioContext();
  if (!c) return;
  if (on) {
    humUsers += 1;
    if (humUsers > 1 && hum) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.value = 148;
    filter.type = "bandpass";
    filter.frequency.value = 920;
    filter.Q.value = 6;
    gain.gain.value = 0.0001;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.018, c.currentTime + 0.06);
    hum = { osc, gain, filter };
  } else {
    humUsers = Math.max(0, humUsers - 1);
    if (humUsers > 0 || !hum) return;
    const t = c.currentTime;
    hum.gain.gain.cancelScheduledValues(t);
    hum.gain.gain.setValueAtTime(Math.max(0.0001, hum.gain.gain.value), t);
    hum.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    const node = hum;
    hum = null;
    window.setTimeout(() => {
      try {
        node.osc.stop();
        node.osc.disconnect();
        node.filter.disconnect();
        node.gain.disconnect();
      } catch {
        /* already stopped */
      }
    }, 120);
  }
}

export function playWin() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const freqs = [523, 659, 784];
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t + i * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.05, t + i * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.08 + 0.22);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t + i * 0.08);
    osc.stop(t + i * 0.08 + 0.24);
  });
}

export function playFail() {
  const c = getAudioContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.28);
  gain.gain.setValueAtTime(0.04, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.32);
}
