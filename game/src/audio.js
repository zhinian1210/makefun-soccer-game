// Sounds, synthesized live with WebAudio: no audio files, no network. A kick thump, a
// referee's whistle, a goal cheer (filtered noise swelling like a crowd) and a soft click.
// Everything is created lazily on the first user gesture, so browsers that block audio
// before interaction stay silent instead of erroring.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    kick() {
      tone(150, 0.12, 'sine', 0.5, 55);
      noise(0.06, 0.18, 900);
    },
    click() {
      tone(880, 0.06, 'triangle', 0.18);
    },
    save() {
      tone(320, 0.14, 'triangle', 0.3, 180);
      noise(0.12, 0.12, 1400);
    },
    whistle(blasts) {
      if (!ensure()) return;
      const count = blasts || 1;
      for (let i = 0; i < count; i += 1) {
        setTimeout(() => tone(2350, 0.22, 'square', 0.12), i * 280);
      }
    },
    goal() {
      // A rising crowd swell, then the whistle.
      noise(1.6, 0.5, 700);
      tone(523, 0.5, 'triangle', 0.12, 784);
      setTimeout(() => this.whistle(1), 500);
    },
  };
}
