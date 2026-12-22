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
    if (master) master.gain.value = muted ? 0 : 0.22;
    if (musicGain) musicGain.gain.value = musicOn ? 0.34 : 0;
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    sfx = ctx.createGain();
    musicGain = ctx.createGain();
    sfx.connect(master);
    musicGain.connect(master);
    master.connect(ctx.destination);
    applyGains();
    return ctx;
  }

  function startMusic() {
    const c = ensure();
    if (!c || musicStarted) return;
    musicStarted = true;
    const now = c.currentTime;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 640;
    filter.connect(musicGain);

    const drone = c.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 55;
    const droneGain = c.createGain();
    droneGain.gain.value = 0.22;
    drone.connect(droneGain);
    droneGain.connect(filter);
    drone.start(now);

    const fifth = c.createOscillator();
    fifth.type = "triangle";
    fifth.frequency.value = 82.5;
    const fifthGain = c.createGain();
    fifthGain.gain.value = 0.08;
    fifth.connect(fifthGain);
    fifthGain.connect(filter);
    fifth.start(now);

    const shimmer = c.createOscillator();
    shimmer.type = "sine";
    shimmer.frequency.value = 220;
    const shimmerGain = c.createGain();
    shimmerGain.gain.value = 0.035;
    shimmer.connect(shimmerGain);
    shimmerGain.connect(filter);
    shimmer.start(now);

    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === "suspended") c.resume();
    startMusic();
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
