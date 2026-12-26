/** Synthesized arcade audio. No external samples. */

export function createAudio() {
  let ctx = null;
  let master = null;
  let sfx = null;
  let musicGain = null;
  let musicStarted = false;
  let muted = localStorage.getItem("vr-mute") === "1";
  let musicOn = localStorage.getItem("vr-music") !== "0";

  function applyGains() {
    if (!master) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : 0.55, t, 0.05);
    musicGain.gain.setTargetAtTime(musicOn ? 0.68 : 0, t, 0.08);
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    sfx = ctx.createGain();
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.006;
    comp.release.value = 0.25;
    sfx.connect(master);
    musicGain.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);
    applyGains();
    return ctx;
  }

  // Cinematic space pad: A minor progression (Am - F - C - G), roots in Hz.
  const CHORDS = [
    [110, 130.81, 164.81, 220],
    [87.31, 110, 130.81, 174.61],
    [65.41, 98, 130.81, 164.81],
    [98, 123.47, 146.83, 196],
  ];
  const ARP = [[440, 523.25, 659.25, 523.25], [349.23, 440, 523.25, 440], [392, 523.25, 659.25, 523.25], [392, 493.88, 587.33, 493.88]];
  let musicTimer = null;
  let padVoices = [];
  let chordIdx = 0;
  let step = 0;
  let melodyBus = null;

  function setChord(i) {
    const c = ctx;
    const t = c.currentTime;
    CHORDS[i].forEach((f, v) => {
      padVoices[v * 2].frequency.setTargetAtTime(f, t, 0.6);
      padVoices[v * 2 + 1].frequency.setTargetAtTime(f * 1.004, t, 0.6);
    });
  }

  function pluck(freq, when, dur, peak) {
    const c = ctx;
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(melodyBus);
    o.start(when);
    o.stop(when + dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }

  function tick() {
    if (!ctx || ctx.state !== "running" || !musicOn || muted || document.hidden) return;
    const t = ctx.currentTime + 0.05;
    if (step % 16 === 0) {
      setChord(chordIdx);
      pluck(CHORDS[chordIdx][0] / 2, t, 3.2, 0.22);
    }
    const n = ARP[chordIdx][step % 4];
    pluck(n, t, 1.4, step % 4 === 0 ? 0.075 : 0.05);
    step++;
    if (step % 16 === 0) chordIdx = (chordIdx + 1) % CHORDS.length;
  }

  function startMusic() {
    const c = ensure();
    if (!c || musicStarted) return;
    musicStarted = true;
    const now = c.currentTime;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1450;
    filter.Q.value = 0.7;
    filter.connect(musicGain);

    // Simple feedback delay "space" for the melodic layer.
    melodyBus = c.createGain();
    melodyBus.gain.value = 0.9;
    const delay = c.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const fb = c.createGain();
    fb.gain.value = 0.38;
    const wet = c.createGain();
    wet.gain.value = 0.45;
    melodyBus.connect(filter);
    melodyBus.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(filter);

    const add = (type, freq, gain) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = c.createGain();
      g.gain.value = gain;
      o.connect(g);
      g.connect(filter);
      o.start(now);
      return o;
    };
    add("sine", 55, 0.26); // sub drone
    add("triangle", 82.5, 0.07); // fifth

    // Detuned sawtooth pad through its own softer filter.
    const padFilter = c.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 900;
    padFilter.connect(filter);
    CHORDS[0].forEach((f) => {
      for (const d of [1, 1.004]) {
        const o = c.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f * d;
        const g = c.createGain();
        g.gain.value = 0.028;
        o.connect(g);
        g.connect(padFilter);
        o.start(now);
        padVoices.push(o);
      }
    });

    // Slow breathing on the pad + filter sweep.
    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 420;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
    const lfo2 = c.createOscillator();
    lfo2.frequency.value = 0.11;
    const lfo2Gain = c.createGain();
    lfo2Gain.gain.value = 380;
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(padFilter.frequency);
    lfo2.start(now);

    musicTimer = setInterval(tick, 500);
  }

  let listenersAdded = false;
  function addUnlockListeners() {
    if (listenersAdded || typeof window === "undefined") return;
    listenersAdded = true;
    const h = () => {
      const c = ensure();
      if (c && c.state !== "running") c.resume().catch(() => {});
      if (c) startMusic();
      if (c && c.state === "running") {
        ["touchend", "pointerdown", "click", "keydown"].forEach((e) => window.removeEventListener(e, h, true));
      }
    };
    ["touchend", "pointerdown", "click", "keydown"].forEach((e) => window.addEventListener(e, h, true));
  }
  addUnlockListeners();

  function unlock() {
    const c = ensure();
    if (c && c.state !== "running") {
      try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    startMusic();
    applyGains();
  }

  function envGain(duration, peak = 0.8) {
    const c = ensure();
    const g = c.createGain();
    const now = c.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    g.connect(sfx);
    return g;
  }

  function tone(freq, duration, type, peak, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), c.currentTime + duration);
    o.connect(envGain(duration, peak));
    o.start();
    o.stop(c.currentTime + duration + 0.02);
  }

  function noise(duration, peak, hpFreq) {
    const c = ensure();
    if (!c || muted) return;
    const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hpFreq || 400;
    src.connect(filter);
    filter.connect(envGain(duration, peak));
    src.start();
  }

  let lastShot = 0;
  return {
    unlock,
    get muted() {
      return muted;
    },
    get musicOn() {
      return musicOn;
    },
    setMuted(value) {
      muted = !!value;
      localStorage.setItem("vr-mute", muted ? "1" : "0");
      applyGains();
    },
    toggle() {
      this.setMuted(!muted);
      return muted;
    },
    setMusic(value) {
      musicOn = !!value;
      localStorage.setItem("vr-music", musicOn ? "1" : "0");
      unlock();
      applyGains();
      return musicOn;
    },
    toggleMusic() {
      return this.setMusic(!musicOn);
    },
    inspect() {
      ensure();
      return {
        muted,
        musicOn,
        master: master ? master.gain.value : null,
        music: musicGain ? musicGain.gain.value : null,
        sfx: sfx ? sfx.gain.value : null,
        musicStarted,
      };
    },
    ui() {
      unlock();
      tone(520, 0.08, "triangle", 0.25, 780);
    },
    shot() {
      const now = performance.now();
      if (now - lastShot < 45) return;
      lastShot = now;
      tone(880, 0.07, "square", 0.12, 420);
      tone(1320, 0.05, "sawtooth", 0.05, 600);
    },
    explosion(size = 1) {
      noise(0.28 + size * 0.12, 0.55, 180);
      tone(140, 0.32, "sawtooth", 0.28, 40);
    },
    ring() {
      // Bright ascending bonus chime for flying cleanly through a gate ring
      tone(784, 0.1, "sine", 0.32, 1175);
      tone(1175, 0.16, "triangle", 0.26, 1568);
      tone(1568, 0.26, "sine", 0.2, 2093);
    },
    power() {
      tone(440, 0.12, "triangle", 0.3, 880);
      tone(660, 0.18, "sine", 0.22, 1320);
    },
    shield() {
      tone(300, 0.16, "sine", 0.28, 180);
      noise(0.12, 0.2, 900);
    },
    hurt() {
      tone(180, 0.18, "square", 0.22, 70);
    },
    dash() {
      tone(240, 0.12, "sawtooth", 0.16, 720);
    },
    nova() {
      noise(0.45, 0.5, 120);
      tone(90, 0.5, "sawtooth", 0.35, 30);
      tone(420, 0.3, "triangle", 0.2, 80);
    },
    bossWarn() {
      tone(180, 0.35, "square", 0.28, 140);
      setTimeout(() => tone(180, 0.35, "square", 0.28, 140), 280);
      setTimeout(() => tone(140, 0.5, "sawtooth", 0.3, 90), 560);
    },
    wave() {
      tone(360, 0.16, "triangle", 0.22, 540);
    },
  };
}
