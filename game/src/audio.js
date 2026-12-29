// Procedural WebAudio: granite rumble, brush swish, stone clack and a
// little wooden chime for points. No audio files, nothing fetched.

let ctx = null;
let master = null;
let slideGain = null;
let brushGain = null;
let muted = false;

function noiseBuffer(seconds = 2) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Pinkish noise: a stone on pebble rumbles, it does not hiss.
    const white = Math.random() * 2 - 1;
    last = last * 0.82 + white * 0.18;
    data[i] = last * 2.4;
  }
  return buffer;
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.85;
  master.connect(ctx.destination);

  const buffer = noiseBuffer();

  const slide = ctx.createBufferSource();
  slide.buffer = buffer; slide.loop = true;
  const slideFilter = ctx.createBiquadFilter();
  slideFilter.type = 'lowpass'; slideFilter.frequency.value = 420;
  slideGain = ctx.createGain(); slideGain.gain.value = 0;
  slide.connect(slideFilter).connect(slideGain).connect(master);
  slide.start();

  const brush = ctx.createBufferSource();
  brush.buffer = buffer; brush.loop = true; brush.playbackRate.value = 1.7;
  const brushFilter = ctx.createBiquadFilter();
  brushFilter.type = 'bandpass'; brushFilter.frequency.value = 1900; brushFilter.Q.value = 0.8;
  brushGain = ctx.createGain(); brushGain.gain.value = 0;
  brush.connect(brushFilter).connect(brushGain).connect(master);
  brush.start();
}

export function setSlideLevel(speed) {
  if (!ctx || !slideGain) return;
  const level = Math.min(0.5, Math.max(0, speed / 900));
  slideGain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
}

export function setBrushLevel(active) {
  if (!ctx || !brushGain) return;
  brushGain.gain.setTargetAtTime(active ? 0.22 : 0, ctx.currentTime, 0.05);
}

export function playClack(strength = 0.5) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(2100 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(640, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.12);
}

export function playChime(points) {
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(points + 1, notes.length); i++) {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = notes[i];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.55);
  }
}

export function playClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square'; osc.frequency.value = 880;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.06);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.85;
  return muted;
}

export function isMuted() { return muted; }
