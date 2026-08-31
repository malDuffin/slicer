import { getAudioContext, unlockAudio } from "./audio";

const BPM = 100;
const BEAT = 60 / BPM;
const STEP = BEAT / 4;

type Voice = { stop: () => void };

let running = false;
let wanted = true;
if (typeof window !== "undefined") {
  try {
    const raw = localStorage.getItem("slice-prefs-v1");
    if (raw) wanted = (JSON.parse(raw) as { music?: boolean }).music !== false;
  } catch {
    wanted = true;
  }
}
let stepCount = 0;
let nextStep = 0;
let timer = 0;
let master: GainNode | null = null;
let delay: DelayNode | null = null;
let voices: Voice[] = [];
let noiseBuf: AudioBuffer | null = null;

function noise(c: AudioContext) {
  if (!noiseBuf) {
    const buf = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
  }
  return noiseBuf;
}

function env(c: AudioContext, dest: AudioNode, t: number, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.003, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dest);
  return g;
}

function kick(c: AudioContext, dest: AudioNode, t: number, hard = false) {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(hard ? 168 : 140, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
  const g = env(c, dest, t, hard ? 0.22 : 0.16, 0.004, hard ? 0.28 : 0.22);
  o.connect(g);
  o.start(t);
  o.stop(t + 0.32);
  const click = c.createOscillator();
  click.type = "square";
  click.frequency.value = 92;
  const cg = env(c, dest, t, 0.04, 0.001, 0.03);
  click.connect(cg);
  click.start(t);
  click.stop(t + 0.04);
}

function snare(c: AudioContext, dest: AudioNode, t: number) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  bp.Q.value = 0.7;
  src.connect(bp);
  bp.connect(env(c, dest, t, 0.09, 0.002, 0.14));
  src.start(t);
  src.stop(t + 0.18);
  const tone = c.createOscillator();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(210, t);
  tone.frequency.exponentialRampToValueAtTime(140, t + 0.1);
  tone.connect(env(c, dest, t, 0.05, 0.002, 0.12));
  tone.start(t);
  tone.stop(t + 0.14);
}

function hat(c: AudioContext, dest: AudioNode, t: number, open = false, peak = 0.03) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = open ? 5200 : 8200;
  src.connect(hp);
  hp.connect(env(c, dest, t, peak, 0.001, open ? 0.16 : 0.04));
  src.start(t);
  src.stop(t + (open ? 0.18 : 0.05));
}

function taiko(c: AudioContext, dest: AudioNode, t: number, freq = 90) {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(freq * 1.8, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.12);
  o.connect(env(c, dest, t, 0.11, 0.005, 0.32));
  o.start(t);
  o.stop(t + 0.36);
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 700;
  src.connect(lp);
  lp.connect(env(c, dest, t, 0.05, 0.002, 0.18));
  src.start(t);
  src.stop(t + 0.2);
}

function laser(c: AudioContext, dest: AudioNode, t: number, up = false) {
  const o = c.createOscillator();
  o.type = "sawtooth";
  if (up) {
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(1760, t + 0.12);
  } else {
    o.frequency.setValueAtTime(2400, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.16);
  }
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1400;
  bp.Q.value = 6;
  o.connect(bp);
  bp.connect(env(c, dest, t, 0.045, 0.004, 0.16));
  o.start(t);
  o.stop(t + 0.2);
}

function koto(c: AudioContext, dest: AudioNode, t: number, freq: number, peak = 0.055) {
  const a = c.createOscillator();
  const b = c.createOscillator();
  a.type = "sawtooth";
  b.type = "triangle";
  a.frequency.setValueAtTime(freq * 1.02, t);
  a.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
  b.frequency.value = freq * 2.005;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq * 2.4;
  bp.Q.value = 8;
  a.connect(bp);
  b.connect(bp);
  bp.connect(env(c, dest, t, peak, 0.004, 0.42));
  if (delay) bp.connect(delay);
  a.start(t);
  b.start(t);
  a.stop(t + 0.5);
  b.stop(t + 0.5);
}

function bassHit(c: AudioContext, dest: AudioNode, t: number, freq: number) {
  const a = c.createOscillator();
  const b = c.createOscillator();
  a.type = "sine";
  b.type = "square";
  a.frequency.setValueAtTime(freq * 0.97, t);
  a.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
  b.frequency.value = freq * 0.5;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(280, t);
  lp.frequency.exponentialRampToValueAtTime(140, t + 0.28);
  a.connect(lp);
  b.connect(lp);
  lp.connect(env(c, dest, t, 0.12, 0.006, 0.36));
  a.start(t);
  b.start(t);
  a.stop(t + 0.4);
  b.stop(t + 0.4);
}

function stab(c: AudioContext, dest: AudioNode, t: number, freqs: number[]) {
  for (const f of freqs) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(480, t + 0.22);
    o.connect(lp);
    lp.connect(env(c, dest, t, 0.028, 0.008, 0.28));
    if (delay) lp.connect(delay);
    o.start(t);
    o.stop(t + 0.32);
  }
}

function riser(c: AudioContext, dest: AudioNode, t: number) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(400, t);
  hp.frequency.exponentialRampToValueAtTime(6000, t + 0.7);
  src.connect(hp);
  hp.connect(env(c, dest, t, 0.04, 0.08, 0.7));
  src.start(t);
  src.stop(t + 0.8);
}

const ROOT = 55;
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17];
const riff = [0, 7, 10, 12, 10, 7, 3, 0, 7, 12, 15, 12, 10, 7, 5, 3];
const melody = [12, 15, 19, 17, 15, 12, 10, 12, 19, 22, 19, 15, 12, 10, 7, 10];

function midi(semi: number) {
  return ROOT * Math.pow(2, semi / 12);
}

function startPad(c: AudioContext, dest: AudioNode): Voice {
  const g = c.createGain();
  g.gain.value = 0.0001;
  g.gain.exponentialRampToValueAtTime(0.035, c.currentTime + 2.2);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 520;
  lp.Q.value = 0.7;
  lp.connect(g);
  g.connect(dest);
  const oscs: OscillatorNode[] = [];
  for (const f of [ROOT, ROOT * 1.5, ROOT * 2 * 0.997, ROOT * 3 / 2 * 1.004]) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.connect(lp);
    o.start();
    oscs.push(o);
  }
  const lfo = c.createOscillator();
  const lfoG = c.createGain();
  lfo.frequency.value = 0.08;
  lfoG.gain.value = 180;
  lfo.connect(lfoG);
  lfoG.connect(lp.frequency);
  lfo.start();
  return {
    stop: () => {
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6);
      window.setTimeout(() => {
        for (const o of oscs) {
          try {
            o.stop();
          } catch {
            /* */
          }
        }
        try {
          lfo.stop();
        } catch {
          /* */
        }
      }, 650);
    },
  };
}

function scheduleAhead(c: AudioContext, dest: AudioNode) {
  const horizon = c.currentTime + 0.85;
  while (nextStep < horizon) {
    const t = nextStep;
    const s = stepCount % 16;
    const bar = Math.floor(stepCount / 16) % 16;
    const drop = bar % 8 >= 4;
    const peak = bar % 16 >= 12;

    if (s === 0 || s === 8) kick(c, dest, t, s === 0);
    if (s === 4 || s === 12) snare(c, dest, t);
    if (s === 14 && drop) taiko(c, dest, t, 72);
    if (s % 2 === 0) hat(c, dest, t, s === 6 || s === 14, drop ? 0.034 : 0.02);
    if (drop && s % 2 === 1) hat(c, dest, t, false, 0.012);
    if (peak && (s === 3 || s === 11)) laser(c, dest, t, false);
    if (s === 15 && bar % 4 === 3) laser(c, dest, t, true);

    if (s % 2 === 0) {
      const n = riff[(s / 2 + bar) % riff.length] ?? 0;
      bassHit(c, dest, t, midi(MINOR.includes(n) ? n : n));
    }

    if (drop && s % 2 === 0) {
      const n = riff[s / 2] ?? 0;
      koto(c, dest, t, midi(n + 12), s === 0 ? 0.07 : 0.04);
    }

    if (peak && s % 2 === 0) {
      const n = melody[s / 2] ?? 12;
      koto(c, dest, t, midi(n + 12), 0.05);
    }

    if (s === 0 && (bar % 4 === 0)) {
      stab(c, dest, t, [midi(0 + 24), midi(7 + 24), midi(10 + 24)]);
    }
    if (s === 0 && bar % 8 === 7) riser(c, dest, t);

    nextStep += STEP;
    stepCount += 1;
  }
}

function loop() {
  if (!running) return;
  const c = getAudioContext();
  if (c && master) scheduleAhead(c, master);
  timer = window.setTimeout(loop, 70);
}

export function startMusic() {
  if (!wanted || running) return;
  unlockAudio();
  const c = getAudioContext();
  if (!c) return;
  master = c.createGain();
  master.gain.value = 0.58;
  const verb = c.createDelay();
  verb.delayTime.value = 0.28;
  const fb = c.createGain();
  fb.gain.value = 0.28;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 500;
  verb.connect(fb);
  fb.connect(verb);
  verb.connect(hp);
  hp.connect(master);
  delay = verb;
  master.connect(c.destination);
  voices = [startPad(c, master)];
  stepCount = 0;
  nextStep = c.currentTime + 0.08;
  running = true;
  loop();
}

export function stopMusic() {
  running = false;
  window.clearTimeout(timer);
  for (const v of voices) v.stop();
  voices = [];
  delay = null;
  if (master) {
    const g = master;
    g.gain.cancelScheduledValues(g.context.currentTime);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), g.context.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, g.context.currentTime + 0.4);
    window.setTimeout(() => {
      try {
        g.disconnect();
      } catch {
        /* already gone */
      }
    }, 450);
  }
  master = null;
}

export function setMusicWanted(on: boolean) {
  wanted = on;
  if (on) startMusic();
  else stopMusic();
}

export function isMusicWanted() {
  return wanted;
}

export function isMusicRunning() {
  return running;
}
