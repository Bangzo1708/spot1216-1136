// WebAudio sound effects for Lantern Harbor: every sound is synthesised live,
// no audio files and no network. A soft harbour bell for a find, a low wooden
// thud for a mistake, a little harp arpeggio when a level is cleared.

let context = null;
let muted = false;

function ensureContext() {
  if (context) {
    if (context.state === "suspended") context.resume();
    return context;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  context = new AC();
  return context;
}

/** One enveloped oscillator note. */
function tone(freq, { type = "sine", at = 0, length = 0.25, gain = 0.16, slideTo = null } = {}) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

/** Harbour bell: fundamental plus quiet inharmonic partials, combo raises pitch. */
export function playFind(combo = 0) {
  const base = 659.25 * Math.pow(2, Math.min(combo, 8) / 12);
  tone(base, { type: "sine", length: 0.55, gain: 0.2 });
  tone(base * 2.76, { type: "sine", length: 0.3, gain: 0.05 });
  tone(base * 5.4, { type: "sine", length: 0.16, gain: 0.02 });
  tone(base * 1.5, { type: "triangle", at: 0.05, length: 0.35, gain: 0.08 });
}

/** Dull thud and a downward buzz for a wrong click. */
export function playMistake() {
  tone(140, { type: "triangle", length: 0.22, gain: 0.22, slideTo: 82 });
  tone(196, { type: "sawtooth", length: 0.16, gain: 0.045, slideTo: 130 });
}

/** A sparkle sweep when a hint lantern lights the way. */
export function playHint() {
  [880, 1174.66, 1567.98].forEach((f, i) =>
    tone(f, { type: "sine", at: i * 0.07, length: 0.3, gain: 0.1 }),
  );
}

/** Level cleared: rising major arpeggio with a bell on top. */
export function playClear() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone(f, { type: "triangle", at: i * 0.11, length: 0.5, gain: 0.16 }),
  );
  tone(1567.98, { type: "sine", at: 0.46, length: 0.8, gain: 0.1 });
}

/** Time out: two falling notes, like a foghorn sighing. */
export function playLose() {
  tone(220, { type: "sine", length: 0.5, gain: 0.18, slideTo: 174.61 });
  tone(174.61, { type: "sine", at: 0.42, length: 0.9, gain: 0.16, slideTo: 146.83 });
}

/** Tiny UI tick for buttons and level changes. */
export function playTick() {
  tone(1046.5, { type: "sine", length: 0.08, gain: 0.06 });
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
