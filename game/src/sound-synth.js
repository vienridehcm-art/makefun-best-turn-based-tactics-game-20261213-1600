// WebAudio synth effects — no audio files. Short oscillator blips per event.
let ctx = null;
let muted = false;
export const setMuted = (m) => { muted = m; };
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur);
  } catch (e) { /* audio is optional */ }
}

export function playSound(kind) {
  switch (kind) {
    case 'select': tone(660, 0.07, 'triangle', 0.06); break;
    case 'move': tone(330, 0.09, 'triangle', 0.05, 120); break;
    case 'hit': tone(180, 0.14, 'square', 0.1, -90); break;
    case 'crit': tone(880, 0.2, 'square', 0.12, -420); tone(1320, 0.16, 'triangle', 0.08); break;
    case 'miss': tone(520, 0.12, 'sine', 0.06, -260); break;
    case 'heal': tone(523, 0.18, 'sine', 0.08, 260); break;
    case 'aoe': tone(120, 0.3, 'sawtooth', 0.13, -60); break;
    case 'death': tone(220, 0.32, 'triangle', 0.1, -150); break;
    case 'phase': tone(196, 0.4, 'sawtooth', 0.12, 392); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.1), i * 130)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.1), i * 160)); break;
    case 'coin': tone(988, 0.09, 'square', 0.05); tone(1319, 0.14, 'square', 0.05); break;
    default: tone(440, 0.08, 'triangle', 0.05);
  }
}
