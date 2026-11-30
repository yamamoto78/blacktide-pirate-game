// Blacktide — A Pirate's Fortune: every sound, made from nothing.
// One file, one job: synthesized audio — cannon booms, splashes, coins,
// creaking rigging and a low sea shanty, all from WebAudio oscillators.
// No sound files are loaded; nothing here can fail the game if audio is off.

/** A fresh sound board. Call unlock() from a user gesture once. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: 0,
    musicStep: 0,
    unlocked: false,
  };
}

/** Create the AudioContext after a user gesture. Safe to call any time. */
export function unlockAudio(audio) {
  if (audio.unlocked) return;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.unlocked = true;
  } catch {
    audio.ctx = null;
  }
}

/** Silence or restore the master gain. */
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.setValueAtTime(muted ? 0 : 0.5, audio.ctx.currentTime);
  }
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playNoise(audio, { duration, filterFreq, gain, type = 'lowpass', when = 0 }) {
  if (!audio.ctx || !audio.master) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime + when;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, duration);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  source.connect(filter).connect(g).connect(audio.master);
  source.start(t);
  source.stop(t + duration + 0.05);
}

function playTone(audio, { freq, freqEnd, duration, gain, type = 'sine', when = 0 }) {
  if (!audio.ctx || !audio.master) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(g).connect(audio.master);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/** A cannon's weight: a low boom, a crack, and a long rolling tail. */
export function soundCannon(audio) {
  playTone(audio, { freq: 90, freqEnd: 38, duration: 0.5, gain: 0.9, type: 'sine' });
  playNoise(audio, { duration: 0.28, filterFreq: 900, gain: 0.7 });
  playNoise(audio, { duration: 0.9, filterFreq: 220, gain: 0.35, when: 0.05 });
}

/** A ball striking water: a bright splash. */
export function soundSplash(audio) {
  playNoise(audio, { duration: 0.35, filterFreq: 1400, gain: 0.25, type: 'bandpass' });
}

/** A ball striking wood: a hard thud with a crack. */
export function soundHit(audio) {
  playNoise(audio, { duration: 0.18, filterFreq: 500, gain: 0.6 });
  playTone(audio, { freq: 160, freqEnd: 70, duration: 0.2, gain: 0.4, type: 'triangle' });
}

/** Gold changing hands: two bright coins. */
export function soundCoin(audio) {
  playTone(audio, { freq: 1320, duration: 0.12, gain: 0.22, type: 'square' });
  playTone(audio, { freq: 1760, duration: 0.18, gain: 0.18, type: 'square', when: 0.08 });
}

/** A sail set or struck: canvas snapping in the wind. */
export function soundSail(audio) {
  playNoise(audio, { duration: 0.4, filterFreq: 600, gain: 0.2, type: 'bandpass' });
}

/** A ship going down: a long groan of timber. */
export function soundSink(audio) {
  playTone(audio, { freq: 220, freqEnd: 55, duration: 1.1, gain: 0.5, type: 'sawtooth' });
  playNoise(audio, { duration: 1.0, filterFreq: 300, gain: 0.3, when: 0.2 });
}

/** A short victorious fanfare of three notes. */
export function soundFanfare(audio) {
  [523, 659, 784].forEach((freq, i) => {
    playTone(audio, { freq, duration: 0.35, gain: 0.25, type: 'triangle', when: i * 0.16 });
  });
}

// A slow shanty in A minor, plucked one note at a time under the action.
// A E A E | F E D E | A E A E | G E D C — the sea hums it to herself.
const SHANTY = [110, 164.8, 110, 164.8, 174.6, 164.8, 146.8, 164.8,
  110, 164.8, 110, 164.8, 196, 164.8, 146.8, 130.8];

/** Advance the shanty by dt seconds; a note sounds every half second. */
export function updateMusic(audio, dt) {
  if (!audio.ctx || audio.muted) return;
  audio.musicTimer += dt;
  while (audio.musicTimer >= 0.5) {
    audio.musicTimer -= 0.5;
    const freq = SHANTY[audio.musicStep % SHANTY.length];
    playTone(audio, { freq, duration: 0.55, gain: 0.06, type: 'triangle' });
    if (audio.musicStep % 4 === 0) {
      playTone(audio, { freq: freq / 2, duration: 1.8, gain: 0.05, type: 'sine' });
    }
    audio.musicStep += 1;
  }
}
