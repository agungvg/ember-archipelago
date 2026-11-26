// Procedural audio only — no files. Engine hum + wind noise + ring chime.
// Starts on the first user gesture; silent in headless screenshots.
export function createAudio() {
  let ctx = null, engGain = null, windGain = null, engOsc = null, engOsc2 = null;
  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engGain = ctx.createGain(); engGain.gain.value = 0; engGain.connect(ctx.destination);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      lp.connect(engGain);
      engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 52;
      engOsc2 = ctx.createOscillator(); engOsc2.type = 'sawtooth'; engOsc2.frequency.value = 78;
      engOsc.connect(lp); engOsc2.connect(lp); engOsc.start(); engOsc2.start();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      noise.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination);
      noise.start();
    } catch { ctx = null; }
  }
  return {
    init,
    update(throttle, speed) {
      if (!ctx) return;
      engGain.gain.value = 0.05 + throttle * 0.06;
      engOsc.frequency.value = 46 + throttle * 42;
      engOsc2.frequency.value = 69 + throttle * 60;
      windGain.gain.value = Math.min(0.12, speed * 0.0012);
    },
    chime() {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.18, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.5);
    },
  };
}
