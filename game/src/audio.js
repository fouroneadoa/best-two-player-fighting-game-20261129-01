// Synthesised sound effects (WebAudio, no audio files): a thud for hits, a clink for
// blocks, a whoosh for specials, a low boom for K.O. Nothing plays before the first
// user gesture, and a missing AudioContext never breaks the game.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { ctx = null; }
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(gain, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(); osc.stop(c.currentTime + dur);
    } catch { /* sound is garnish, never fatal */ }
  }
  return {
    unlock() { ensure(); },
    hit(heavy) { tone(heavy ? 90 : 140, 0.12, 'square', 0.16, 50); },
    block() { tone(880, 0.06, 'triangle', 0.1, 660); },
    special() { tone(300, 0.3, 'sawtooth', 0.12, 900); },
    ko() { tone(60, 0.7, 'sine', 0.25, 30); tone(440, 0.25, 'square', 0.08, 110); },
    round() { tone(523, 0.12, 'triangle', 0.12); tone(784, 0.2, 'triangle', 0.12); },
  };
}
