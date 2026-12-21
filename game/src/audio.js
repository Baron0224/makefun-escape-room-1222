// audio.js — every sound is synthesized with WebAudio at the moment it is needed.
// No audio files, no network: clicks have weight, locks clunk, pickups chime.

export function createAudioEngine() {
  let context = null;

  function ensureContext() {
    if (context) return context;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    } catch {
      return null;
    }
    return context;
  }

  function tone({ freq, at = 0, dur = 0.08, type = 'sine', gain = 0.12 }) {
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      amp.gain.setValueAtTime(gain, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch {
      // Sound is decoration; a silent game still plays.
    }
  }

  function playClickSound() {
    tone({ freq: 320, dur: 0.05, type: 'triangle', gain: 0.10 });
  }

  function playKeypadBeepSound() {
    tone({ freq: 740, dur: 0.06, type: 'square', gain: 0.05 });
  }

  function playDialTickSound() {
    tone({ freq: 210, dur: 0.04, type: 'triangle', gain: 0.09 });
    tone({ freq: 140, at: 0.015, dur: 0.04, type: 'triangle', gain: 0.06 });
  }

  function playClunkSound() {
    tone({ freq: 95, dur: 0.14, type: 'sine', gain: 0.22 });
    tone({ freq: 60, at: 0.02, dur: 0.16, type: 'triangle', gain: 0.14 });
  }

  function playErrorBuzzSound() {
    tone({ freq: 150, dur: 0.18, type: 'sawtooth', gain: 0.07 });
    tone({ freq: 142, at: 0.02, dur: 0.18, type: 'sawtooth', gain: 0.05 });
  }

  function playPickupChimeSound() {
    tone({ freq: 880, dur: 0.09, type: 'sine', gain: 0.10 });
    tone({ freq: 1318, at: 0.07, dur: 0.12, type: 'sine', gain: 0.09 });
  }

  function playUnlockSound() {
    tone({ freq: 180, dur: 0.10, type: 'triangle', gain: 0.16 });
    tone({ freq: 523, at: 0.08, dur: 0.12, type: 'sine', gain: 0.11 });
    tone({ freq: 784, at: 0.16, dur: 0.18, type: 'sine', gain: 0.11 });
  }

  function playWinSound() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      tone({ freq, at: i * 0.11, dur: 0.22, type: 'sine', gain: 0.11 });
    });
    tone({ freq: 1318, at: 0.48, dur: 0.4, type: 'sine', gain: 0.10 });
  }

  const SOUND_BY_NAME = {
    click: playClickSound,
    beep: playKeypadBeepSound,
    tick: playDialTickSound,
    clunk: playClunkSound,
    error: playErrorBuzzSound,
    pickup: playPickupChimeSound,
    chime: playPickupChimeSound,
    unlock: playUnlockSound,
    win: playWinSound,
  };

  return {
    play(soundName) {
      const fn = SOUND_BY_NAME[soundName];
      if (fn) fn();
    },
  };
}
