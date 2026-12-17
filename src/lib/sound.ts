'use client';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  getCtx();
}

function playTone(freq: number, duration: number, type: OscillatorType = 'square', gainVal = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function playCountdownBeep(isGo = false, muted = false) {
  if (muted) return;
  if (isGo) {
    playTone(880, 0.25, 'square', 0.1);
    playTone(1174, 0.35, 'square', 0.09, 0.08);
  } else {
    playTone(440, 0.14, 'square', 0.07);
  }
}

export function playCorrectSound(muted = false) {
  if (muted) return;
  playTone(523.25, 0.12, 'square', 0.08, 0);
  playTone(659.25, 0.12, 'square', 0.08, 0.09);
  playTone(783.99, 0.22, 'square', 0.09, 0.18);
}

export function playWrongSound(muted = false) {
  if (muted) return;
  playTone(220, 0.18, 'sawtooth', 0.08, 0);
  playTone(165, 0.28, 'sawtooth', 0.08, 0.15);
}

export function playFanfareSound(muted = false) {
  if (muted) return;
  playTone(523.25, 0.12, 'square', 0.08, 0);
  playTone(659.25, 0.12, 'square', 0.08, 0.11);
  playTone(783.99, 0.12, 'square', 0.08, 0.22);
  playTone(1046.5, 0.38, 'square', 0.1, 0.33);
}
