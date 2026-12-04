// Synthesized sound effects (no audio files needed).
(function (D) {
  let ctx = null, master = null, noiseBuf = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = D.settings.volume;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }

  function out(pan, vol) {
    const g = ctx.createGain();
    g.gain.value = vol;
    if (ctx.createStereoPanner && pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = D.clamp(pan, -1, 1);
      g.connect(p); p.connect(master);
    } else g.connect(master);
    return g;
  }

  function noise(dest, t0, dur, type, freq, q, vol, attack) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (attack || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
  }

  function tone(dest, t0, dur, type, f0, f1, vol) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  const S = {
    init,
    setVolume(v) { if (master) master.gain.value = v; },
    // spatial: {dist, pan}
    shot(wpn, spatial) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const dist = spatial ? spatial.dist : 0;
      const vol = spatial ? D.clamp(1.4 / (1 + dist * 0.09), 0.08, 1) : 1;
      const o = out(spatial ? spatial.pan : 0, vol);
      const lp = spatial ? D.clamp(9000 - dist * 140, 1500, 9000) : 9000;
      if (wpn === 'awp') {
        noise(o, t, 0.55, 'lowpass', lp * 0.6, 0.8, 0.9);
        tone(o, t, 0.35, 'sine', 120, 38, 0.9);
        noise(o, t + 0.02, 0.9, 'bandpass', 600, 0.5, 0.25, 0.05);
      } else if (wpn === 'm4') {
        noise(o, t, 0.16, 'bandpass', 2200, 0.9, 0.55);
        tone(o, t, 0.08, 'triangle', 260, 90, 0.35);
      } else if (wpn === 'ak') {
        noise(o, t, 0.22, 'lowpass', lp, 0.9, 0.85);
        tone(o, t, 0.12, 'square', 170, 55, 0.25);
      } else if (wpn === 'knife') {
        noise(o, t, 0.18, 'highpass', 3000, 0.7, 0.25, 0.04);
      }
    },
    hit(head) {
      if (!ctx) return;
      const t = ctx.currentTime, o = out(0, 0.6);
      if (head) { tone(o, t, 0.25, 'sine', 1900, 1500, 0.5); tone(o, t, 0.12, 'square', 3800, 3000, 0.08); noise(o, t, 0.07, 'highpass', 4000, 1, 0.4); }
      else { tone(o, t, 0.06, 'triangle', 1100, 700, 0.35); noise(o, t, 0.04, 'bandpass', 2500, 1, 0.3); }
    },
    hurt() {
      if (!ctx) return;
      const t = ctx.currentTime, o = out(0, 0.6);
      noise(o, t, 0.18, 'lowpass', 700, 1, 0.8);
      tone(o, t, 0.15, 'sine', 140, 70, 0.6);
    },
    kill() {
      if (!ctx) return;
      const t = ctx.currentTime, o = out(0, 0.5);
      tone(o, t, 0.12, 'sine', 880, 0, 0.5); tone(o, t + 0.1, 0.25, 'sine', 1320, 0, 0.5);
    },
    step(spatial, soft) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const vol = spatial ? D.clamp(1.2 / (1 + spatial.dist * 0.25), 0.02, 0.8) : 0.18;
      const o = out(spatial ? spatial.pan : 0, vol * (soft ? 0.4 : 1));
      noise(o, t, 0.09, 'bandpass', 380 + Math.random() * 200, 1.5, 0.9);
      tone(o, t, 0.06, 'sine', 90, 50, 0.4);
    },
    land() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.3); noise(o, t, 0.12, 'lowpass', 500, 1, 0.9); },
    reload(wpn) {
      if (!ctx) return;
      const t = ctx.currentTime, o = out(0, 0.45);
      noise(o, t + 0.05, 0.05, 'bandpass', 1800, 4, 0.7);
      noise(o, t + 0.5, 0.06, 'bandpass', 1200, 4, 0.8);
      noise(o, t + (wpn === 'awp' ? 1.6 : 1.3), 0.05, 'bandpass', 2400, 5, 0.9);
    },
    boltCycle() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.35); noise(o, t + 0.25, 0.05, 'bandpass', 2000, 6, 0.8); noise(o, t + 0.45, 0.05, 'bandpass', 1500, 6, 0.8); },
    empty() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.4); noise(o, t, 0.03, 'bandpass', 3000, 8, 0.8); },
    scope() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.3); noise(o, t, 0.04, 'bandpass', 2600, 6, 0.6); },
    draw() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.3); noise(o, t, 0.12, 'highpass', 2500, 1, 0.4, 0.03); },
    beep(final) {
      if (!ctx) return;
      const t = ctx.currentTime, o = out(0, 0.4);
      tone(o, t, final ? 0.45 : 0.18, 'square', final ? 1046 : 523, 0, 0.25);
    },
    roundWin() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.35); [523, 659, 784].forEach((f, i) => tone(o, t + i * 0.09, 0.3, 'triangle', f, 0, 0.5)); },
    roundLose() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.35); [392, 330, 262].forEach((f, i) => tone(o, t + i * 0.11, 0.3, 'triangle', f, 0, 0.5)); },
    tick() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.25); tone(o, t, 0.04, 'square', 1500, 0, 0.3); },
    select() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.35); tone(o, t, 0.12, 'triangle', 880, 1320, 0.5); },
    click() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.2); tone(o, t, 0.05, 'triangle', 700, 900, 0.4); },
    coin() { if (!ctx) return; const t = ctx.currentTime, o = out(0, 0.25); tone(o, t, 0.06, 'square', 1200, 0, 0.3); tone(o, t + 0.06, 0.15, 'square', 1800, 0, 0.3); }
  };
  D.sfx = S;
})(window.D);
