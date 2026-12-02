// Sound only: every effect is synthesised with WebAudio, so the game ships no audio files
// and makes no network request. The context is created on the first user gesture (browsers
// block audio before that) and the little bass loop starts with it. M mutes everything.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  /** A minor-key bassline, one note per step; the loop is the game's whole soundtrack. */
  const BASS = [55, 0, 55, 65.41, 49, 0, 55, 73.42];

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    musicTimer = window.setInterval(playBassStep, 150);
    return true;
  }

  function playBassStep() {
    if (!context || muted) return;
    const note = BASS[musicStep % BASS.length];
    musicStep += 1;
    if (note === 0) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = note;
    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(context.currentTime + 0.15);
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!context || muted) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume) {
    if (!context || muted) return;
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    /** Call from a user gesture (start key or click) so the browser allows audio. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Coin blip: the pitch climbs with the combo, so a chain sounds like a climb. */
    coin(combo) {
      tone(620 + Math.min(combo, 12) * 45, 0.12, 'square', 0.16, 1240 + Math.min(combo, 12) * 45);
    },
    /** Near-miss tick: a short high blip, lower than a coin so the two never confuse. */
    tick() {
      tone(1560, 0.05, 'square', 0.08);
    },
    hit() {
      noise(0.18, 0.3);
      tone(180, 0.25, 'sawtooth', 0.22, 55);
    },
    shield() {
      tone(880, 0.1, 'sine', 0.18);
      window.setTimeout(() => tone(1320, 0.14, 'sine', 0.18), 70);
    },
    power() {
      [523, 659, 784, 1047].forEach((freq, index) => {
        window.setTimeout(() => tone(freq, 0.12, 'triangle', 0.18), index * 60);
      });
    },
    wave() {
      tone(392, 0.12, 'triangle', 0.2);
      window.setTimeout(() => tone(587, 0.18, 'triangle', 0.2), 110);
    },
    over() {
      [392, 330, 262, 196].forEach((freq, index) => {
        window.setTimeout(() => tone(freq, 0.22, 'triangle', 0.2), index * 160);
      });
    },
  };
}
