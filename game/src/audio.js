// Starlight Survey: a tiny synthesizer. Three short blips (scan, dock,
// alarm) from one oscillator, created on first use so a page that never
// hears a keypress never asks for audio. Silence costs nothing.
export function createAudio() {
  let context = null;
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }
  function blip(frequency, seconds, type = 'sine', gain = 0.05) {
    const audio = ensure();
    if (!audio) return;
    try {
      if (audio.state === 'suspended') void audio.resume();
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(gain, audio.currentTime);
      envelope.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + seconds);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }
  return {
    scan() { blip(880, 0.18, 'sine', 0.04); },
    dock() { blip(523, 0.12, 'triangle', 0.05); setTimeout(() => blip(784, 0.2, 'triangle', 0.05), 110); },
    alarm() { blip(196, 0.25, 'square', 0.04); },
    win() {
      blip(523, 0.15, 'triangle', 0.05);
      setTimeout(() => blip(659, 0.15, 'triangle', 0.05), 140);
      setTimeout(() => blip(784, 0.3, 'triangle', 0.05), 280);
    },
  };
}
