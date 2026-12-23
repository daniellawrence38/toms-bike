const Sound = (() => {
  const LEVEL = 0.5;
  const MIN = 0.0001;
  let on = false;
  let ctx = null;
  let master = null;
  let noise = null;
  let suspendTimer = 0;
  const wanted = new Map(); // loop name -> opts
  const running = new Map(); // loop name -> stop(now)
  const shots = new Set();

  function init() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const c = new AC();
      const comp = c.createDynamicsCompressor();
      master = c.createGain();
      master.gain.value = MIN;
      master.connect(comp).connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
      ctx = c;
    } catch (e) { /* no audio available */ }
    return !!ctx;
  }

  // A voice owns the nodes of one sound and releases them once every source has ended.
  function voice(out, rate, level) {
    const nodes = [];
    const sources = [];
    let live = 0;
    const self = { rate, t: ctx.currentTime + 0.005 };
    const node = (n, dest) => {
      n.connect(dest);
      nodes.push(n);
      return n;
    };
    self.gain = (value = 1, dest = self.bus) => {
      const g = node(ctx.createGain(), dest);
      g.gain.value = value;
      return g;
    };
    self.bus = self.gain(level, out);
    // points: [[offset, level], ...]; starts and ends near silence to avoid clicks
    self.env = (at, points, dest) => {
      const g = self.gain(MIN, dest);
      g.gain.setValueAtTime(MIN, self.t + at);
      for (const [dt, v] of points) g.gain.exponentialRampToValueAtTime(Math.max(v, MIN), self.t + at + dt);
      return g;
    };
    self.filter = (type, freq, q = 1, dest = self.bus) => {
      const f = node(ctx.createBiquadFilter(), dest);
      Object.assign(f, { type });
      f.frequency.value = freq;
      f.Q.value = q;
      return f;
    };
    // glide a parameter from one value through [value, time] steps
    self.sweep = (param, from, ...steps) => {
      param.setValueAtTime(from, self.t);
      for (const [to, at] of steps) param.exponentialRampToValueAtTime(to, self.t + at);
    };
    const run = (src, at, dur, offset, dest = self.bus) => {
      live++;
      sources.push(node(src, dest));
      src.onended = () => --live || self.free();
      src.start(self.t + at, offset);
      src.stop(self.t + at + dur + 0.02);
      return src;
    };
    self.osc = (type, freq, at, dur, dest) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * rate;
      return run(o, at, dur, 0, dest);
    };
    self.noise = (at, dur, dest) => {
      const s = ctx.createBufferSource();
      Object.assign(s, { buffer: noise, loop: true });
      s.playbackRate.value = rate;
      return run(s, at, dur, Math.random(), dest);
    };
    self.free = () => {
      for (const n of nodes) n.disconnect();
      shots.delete(self);
    };
    self.kill = () => {
      for (const s of sources) {
        try { s.stop(); } catch (e) { /* already stopped */ }
      }
      self.free();
    };
    return self;
  }

  const hit = (peak, dur) => [[0.004, peak], [dur, MIN]];

  const oneShots = {
    squeak(v) {
      const g = v.env(0, [[0.012, 0.16], [0.07, 0.05], [0.09, 0.14], [0.14, MIN]]);
      for (const f of [2900, 3070]) {
        const o = v.osc('sine', f, 0, 0.14, g);
        v.sweep(o.frequency, f * v.rate, [f * 1.28 * v.rate, 0.07], [f * 0.92 * v.rate, 0.14]);
      }
    },
    flap(v) {
      [0, 0.055, 0.125].forEach((at, i) => {
        const g = v.env(at, hit(0.7 - i * 0.15, 0.04));
        v.noise(at, 0.04, v.filter('bandpass', (900 + i * 250) * v.rate, 1.2, g));
      });
    },
    freeze(v) {
      const g = v.env(0, [[0.01, 0.25], [0.22, 0.2], [0.34, MIN]]);
      const lp = v.filter('lowpass', 2400, 1, g);
      for (const f of [440, 446]) {
        const o = v.osc('sawtooth', f, 0, 0.34, lp);
        v.sweep(o.frequency, f * v.rate, [35 * v.rate, 0.32]);
      }
      const t = v.osc('sine', 130, 0.2, 0.15, v.env(0.2, hit(0.8, 0.15)));
      v.sweep(t.frequency, 130 * v.rate, [130 * v.rate, 0.2], [45 * v.rate, 0.34]);
      v.noise(0.2, 0.08, v.filter('highpass', 1500, 0.7, v.env(0.2, hit(0.4, 0.08))));
    },
    scan(v) {
      const g = v.env(0, [[0.3, 0.09], [1.7, 0.14], [2.2, MIN]]);
      const trem = v.gain(0.7, g);
      v.sweep(v.osc('sine', 11, 0, 2.2, v.gain(0.3, trem.gain)).frequency, 9, [22, 2.2]);
      for (const f of [500, 753, 1006]) {
        const o = v.osc('triangle', f, 0, 2.2, trem);
        v.sweep(o.frequency, f * v.rate, [f * 3.2 * v.rate, 2.1]);
      }
      const bp = v.filter('bandpass', 2000, 6, v.env(0, [[0.5, 0.25], [2.2, MIN]]));
      v.sweep(bp.frequency, 1500 * v.rate, [8000 * v.rate, 2.1]);
      v.noise(0, 2.2, bp);
    },
    blip(v) {
      const g = v.env(0, [[0.005, 0.18], [0.04, 0.14], [0.07, MIN]]);
      v.osc('square', 1320, 0, 0.07, v.filter('lowpass', 4000, 0.7, g));
    },
    whoosh(v) {
      const bp = v.filter('bandpass', 400, 1.8, v.env(0, [[0.17, 0.8], [0.3, MIN]]));
      v.sweep(bp.frequency, 350 * v.rate, [3200 * v.rate, 0.2], [900 * v.rate, 0.3]);
      v.noise(0, 0.3, bp);
    },
    slam(v) {
      const thump = v.osc('sine', 160, 0, 0.45, v.env(0, hit(0.9, 0.45)));
      v.sweep(thump.frequency, 160 * v.rate, [34 * v.rate, 0.25]);
      v.noise(0, 0.12, v.filter('lowpass', 3500, 0.7, v.env(0, hit(0.6, 0.12))));
      [523, 809, 1367, 2113].forEach((f, i) => {
        v.osc(i % 2 ? 'sine' : 'square', f, 0, 0.3, v.env(0, hit(0.07 - i * 0.012, 0.3 - i * 0.04)));
      });
    },
    clean(v) {
      [1047, 1319, 1568, 2093, 2637].forEach((f, i) => {
        const at = i * 0.06;
        const g = v.env(at, hit(0.14, 0.2));
        v.osc('sine', f, at, 0.2, g);
        v.osc('triangle', f * 2.01, at, 0.2, v.gain(0.25, g));
      });
    },
    charge(v) {
      const g = v.env(0, [[0.3, 0.07], [1.85, 0.22], [2, MIN]]);
      const trem = v.gain(0.65, g);
      v.sweep(v.osc('sine', 6, 0, 2, v.gain(0.35, trem.gain)).frequency, 6, [34, 1.9]);
      const lp = v.filter('lowpass', 300, 4, trem);
      v.sweep(lp.frequency, 300, [6000, 1.9]);
      for (const f of [55, 55.7, 82.5, 110.6]) {
        const o = v.osc('sawtooth', f, 0, 2, lp);
        v.sweep(o.frequency, f * v.rate, [f * 6 * v.rate, 1.95]);
      }
    },
    flash(v) {
      const boom = v.osc('sine', 110, 0, 1.2, v.env(0, hit(0.9, 1.1)));
      v.sweep(boom.frequency, 110 * v.rate, [28 * v.rate, 0.7]);
      v.noise(0, 1.2, v.filter('highpass', 2500, 0.7, v.env(0, hit(0.35, 1.2))));
      const lp = v.filter('lowpass', 5000, 0.7, v.env(0, hit(0.6, 0.7)));
      v.sweep(lp.frequency, 6000, [200, 0.7]);
      v.noise(0, 0.7, lp);
    },
    chord(v) {
      const g = v.env(0, [[0.03, 0.13], [0.45, 0.08], [0.55, 0.14], [1.2, 0.1], [1.6, MIN]]);
      const lp = v.filter('lowpass', 500, 1.5, g);
      v.sweep(lp.frequency, 500, [4200, 0.12], [1800, 0.45], [5000, 0.62], [1200, 1.6]);
      // D minor stab resolving up to E major
      const stab = (notes, at, dur) => {
        for (const f of notes) {
          for (const d of [0.996, 1.004]) v.osc('sawtooth', f * d, at, dur, v.gain(0.5, lp));
        }
      };
      stab([146.8, 293.7, 349.2, 440], 0, 0.48);
      stab([164.8, 329.6, 415.3, 493.9, 659.3], 0.5, 1.1);
    },
    tap(v) {
      const o = v.osc('sine', 1800, 0, 0.04, v.env(0, [[0.003, 0.2], [0.04, MIN]]));
      v.sweep(o.frequency, 1800 * v.rate, [900 * v.rate, 0.035]);
    },
  };

  // Each loop sets itself up on a voice and may return a cleanup for its timers.
  const loops = {
    rattle(v) {
      let timer = 0;
      const tick = () => {
        const one = voice(v.bus, v.rate * (0.8 + Math.random() * 0.5), 0.3 + Math.random() * 0.7);
        shots.add(one);
        one.noise(0, 0.025, one.filter('bandpass', 3200 * one.rate, 7, one.env(0, hit(0.3, 0.025))));
        one.osc('triangle', 1850, 0, 0.035, one.env(0, hit(0.03, 0.035)));
        timer = setTimeout(tick, 45 + Math.random() * (Math.random() < 0.2 ? 320 : 110));
      };
      tick();
      return () => clearTimeout(timer);
    },
    wind(v) {
      const swell = v.gain(0.22);
      const lp = v.filter('lowpass', 700 * v.rate, 0.8, swell);
      const forever = 1e7;
      v.noise(0, forever, v.filter('highpass', 180, 0.7, lp));
      v.osc('sine', 0.23, 0, forever, v.gain(280, lp.frequency));
      v.osc('sine', 0.37, 0, forever, v.gain(0.07, swell.gain));
    },
  };

  function startLoop(name) {
    if (!on || running.has(name)) return;
    try {
      const { rate = 1, gain = 1 } = wanted.get(name);
      const v = voice(master, rate, MIN);
      fade(v.bus.gain, Math.max(gain, MIN), 0.15);
      const cleanup = loops[name](v);
      running.set(name, (now) => {
        if (cleanup) cleanup();
        if (now) return v.kill();
        fade(v.bus.gain, MIN, 0.06);
        setTimeout(v.kill, 90);
      });
    } catch (e) { /* audio must never break the page */ }
  }

  function stopLoop(name, now) {
    const stop = running.get(name);
    running.delete(name);
    try { stop?.(now); } catch (e) { /* ignore */ }
  }

  function fade(param, to, dur) {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(Math.max(param.value, MIN), t);
    param.exponentialRampToValueAtTime(to, t + dur);
  }

  // Fade the master, then tear everything down once it is silent.
  function powerDown() {
    fade(master.gain, MIN, 0.06);
    suspendTimer = setTimeout(() => {
      for (const name of [...running.keys()]) stopLoop(name, true);
      for (const v of [...shots]) v.kill();
      ctx.suspend()?.catch(() => {});
    }, 80);
  }

  return {
    get on() {
      return on;
    },
    setOn(value) {
      try {
        if (value) {
          if (!init()) return;
          on = true;
          clearTimeout(suspendTimer);
          ctx.resume()?.catch(() => {});
          fade(master.gain, LEVEL, 0.03);
          for (const name of wanted.keys()) startLoop(name);
        } else if (on) {
          on = false;
          powerDown();
        }
      } catch (e) { /* ignore */ }
    },
    play(name, opts) {
      if (!on || !Object.hasOwn(oneShots, name)) return;
      try {
        const { rate = 1, gain = 1 } = opts || {};
        const v = voice(master, rate, gain);
        shots.add(v);
        oneShots[name](v);
      } catch (e) { /* ignore */ }
    },
    loop(name, enable, opts) {
      if (!Object.hasOwn(loops, name)) return;
      if (enable) {
        wanted.set(name, opts || {});
        startLoop(name);
      } else {
        wanted.delete(name);
        stopLoop(name);
      }
    },
    stopAll() {
      wanted.clear();
      for (const name of [...running.keys()]) stopLoop(name);
      // one-shots: dip the master briefly so cutting them does not click
      if (!on) return;
      const cut = [...shots];
      fade(master.gain, MIN, 0.04);
      setTimeout(() => {
        for (const v of cut) v.kill();
        if (on) fade(master.gain, LEVEL, 0.02);
      }, 50);
    },
  };
})();
export { Sound };
