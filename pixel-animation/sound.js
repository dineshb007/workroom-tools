/* Pixel Zeus Universe · Last ferry. All timbres are made in the browser. */
(() => {
  'use strict';

  const beat = 45 / 64; // 32 bars in 90 seconds
  const bar = 4 * beat;
  const cycle = [
    // Bass, electric piano voicing, then melody as beat and pitch pairs over two bars.
    [30, [52, 57, 61, 68], [1.5,73, 2.5,76, 3.5,80, 5,76, 6.5,73]],
    [38, [54, 57, 61, 64], [0.5,69, 1.5,73, 3,76, 5.5,73, 6,69]],
    [37, [52, 57, 59, 64], [1,68, 2.5,71, 3,73, 4.5,76, 6,71]],
    [40, [50, 57, 59, 66], [0.5,69, 1.5,71, 2.5,76, 5,74, 6.5,71]],
    [30, [52, 57, 61, 68], [1.5,73, 2.5,76, 3.5,80, 4.5,81, 5.5,80, 7,76]],
    [38, [54, 57, 61, 64], [0.5,73, 2,69, 3.5,66, 5,69, 6.5,76]],
    [35, [54, 57, 62, 73], [0.5,66, 1,69, 1.5,73, 3,74, 5,73, 6.5,69]],
    [40, [52, 56, 62, 66], [1,68, 2.5,71, 3.5,74, 5,76, 6.5,80]],
    [33, [52, 56, 59, 61], [0.5,81, 1.5,76, 3,73, 4.5,71, 6,68]],
    [37, [52, 56, 59, 64], [0.5,64, 1.5,68, 2.5,71, 4,76, 5.5,73, 6.5,71]],
    [38, [54, 57, 61, 64], [1,66, 2,69, 2.5,73, 3.5,76, 5,81, 6.5,76]],
    [40, [50, 57, 59, 66], [0.5,74, 1.5,71, 3,69, 4.5,68, 6,71, 7,76]],
    [35, [54, 57, 62, 73], [1.5,78, 2.5,74, 4,73, 6,69]],
    [37, [52, 56, 59, 64], [0.5,68, 2.5,71, 4.5,76, 6,73]],
    [38, [54, 57, 61, 64], [0.5,69, 2,73, 3.5,76, 5.5,73, 6,69]],
    [40, [50, 57, 59, 66], [1,66, 2.5,69, 4.5,71, 5.5,68]]
  ];

  // One small sample bank per enabled session. No synthesis in animation frames.
  async function instruments(ctx) {
    // Yield between timbres so the first gesture need not block a whole frame sequence.
    const breathe = () => new Promise(resolve => setTimeout(resolve, 0));
    const hz = 24000;
    const tau = 2 * Math.PI;
    const {sin, exp} = Math;
    let seed = 27531;
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648);
    function sample(seconds, tone) {
      const n = Math.ceil(hz * seconds);
      const buffer = ctx.createBuffer(1, n, hz);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const t = i / hz;
        data[i] = tone(t) * Math.min(1, i / 48, (n - i - 1) / 960);
      }
      return buffer;
    }
    const piano = sample(5.2, t => {
      const x = tau * 261.626 * t + 0.038 * sin(22 * t);
      const tine = sin(x + (0.13 + 0.68 * exp(-9*t)) * sin(2.002 * x));
      const colour = 0.62 * tine + 0.22 * sin(0.997 * x) + 0.11 * sin(2.003 * x) * exp(-1.8*t);
      return colour * (1 - exp(-105*t)) * exp(-0.79*t) * (0.93 + 0.07 * sin(19*t));
    });
    await breathe();
    const bass = sample(4, t => {
      const x = tau * 65.406 * t + 0.33 * (1 - exp(-28*t));
      return (sin(x) * 0.78 + 0.19 * sin(2*x) + 0.06 * sin(3*x)) * (1-exp(-60*t)) * exp(-0.67*t);
    });
    await breathe();
    const glass = sample(4.6, t => {
      const x = tau * 523.251 * t;
      return (0.71 * sin(x) + 0.17 * sin(1.003*x) + 0.09 * sin(2.01*x) * exp(-2*t) +
        0.04 * sin(4.12*x) * exp(-5*t)) * (1-exp(-128*t)) * exp(-1.25*t);
    });
    await breathe();
    const pulse = sample(0.75, t =>
      sin(tau * (50*t + 2.4 * (1-exp(-24*t)))) * (1-exp(-180*t)) * exp(-8*t));
    let hiss = 0;
    const brush = sample(0.32, t => {
      hiss += 0.39 * (random() - hiss);
      return (hiss + 0.11 * sin(tau * 195*t)) * exp(-15*t);
    });
    let surf = 0;
    const wash = sample(2*bar, t => {
      surf += 0.07 * (random() - surf);
      return surf * sin(Math.PI * t / (2*bar)) ** 2;
    });
    await breathe();
    let low = 0, high = 0, roll = 0;
    const thunder = sample(5.8, t => {
      low += 0.036 * (random() - low);
      roll += 0.047 * (low - roll);
      high += 0.005 * (roll - high);
      const swell = (1 - exp(-6*t)) * exp(-0.77*t) + 0.35 * exp(-4 * (t-1.7)**2);
      return Math.tanh(5 * (roll - high)) * swell;
    });
    return {piano, bass, glass, pulse, brush, wash, thunder};
  }

  function createScore(ctx, sounds) {
    const volume = ctx.createGain();
    volume.gain.value = 0;
    volume.connect(ctx.destination);
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = 5100;
    warmth.Q.value = 0.48;
    warmth.connect(volume);

    // Muted dotted-quaver repeats for the keys, away from the rhythm section.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = beat * 0.75;
    const shade = ctx.createBiquadFilter();
    shade.type = 'lowpass';
    shade.frequency.value = 2150;
    const echo = ctx.createGain();
    echo.gain.value = 0.22;
    delay.connect(shade);
    shade.connect(echo);
    echo.connect(delay);
    echo.connect(warmth);

    function voice(sound, time, pitch, level, pan, length, repeat = false) {
      const source = ctx.createBufferSource();
      source.buffer = sounds[sound];
      const rate = 2 ** (pitch / 12);
      source.playbackRate.value = rate;
      const duration = Math.min(length, source.buffer.duration / rate);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level, time);
      gain.gain.setValueAtTime(level, time + duration * 0.76);
      gain.gain.linearRampToValueAtTime(0, time + duration);
      source.connect(gain);
      let last = gain;
      if (pan && ctx.createStereoPanner) {
        last = ctx.createStereoPanner();
        last.pan.value = pan;
        gain.connect(last);
      }
      last.connect(warmth);
      if (repeat) last.connect(delay);
      source.start(time);
      source.stop(time + duration + 0.005);
    }

    function phrase(index, at) {
      const [root, chord, melody] = cycle[index];
      const driving = index >= 2 && index < 14;
      const lift = index >= 6 && index <= 11;
      const second = index === 11 || index === 15 ? [52, 56, 62, 66] : chord;
      function keys(notes, when, level) {
        notes.forEach((pitch, i) => {
          voice('piano', when + [0,0.017,0.031,0.058][i], pitch-60,
            level * [1,0.86,0.8,0.71][i], [-0.38,0.16,-0.13,0.43][i], 4.4, true);
        });
      }
      keys(chord, at + 0.022, 0.13);
      keys(second, at + beat * (index % 2 ? 4.05 : 4.53), 0.092);
      if (lift) keys([chord[1], chord[2]], at + beat * 2.57, 0.054);
      for (let n = 0; n < melody.length; n += 2) {
        const late = melody[n] % 1 ? 0.03 : 0;
        voice('glass', at + beat * melody[n] + late, melody[n+1]-72,
          (lift ? 0.068 : 0.056) * (n % 4 ? 0.79 : 1), 0.42 * Math.sin(n*1.3+index), 2.6, true);
      }
      voice('bass', at, root-36, 0.22, 0, 3.28*beat);
      voice('bass', at + 4*beat, root-36, 0.18, 0, 2.8*beat);
      if (driving) voice('bass', at + 6.55*beat, root-24, 0.085, 0, 0.64*beat);
      for (const b of [0,4]) {
        const t = at + b*beat;
        voice('wash', t, 0, 0.062, b ? -0.8 : 0.8, 2*bar);
        voice('pulse', t, 0, driving ? 0.115 : 0.064, 0, 0.7);
        if (!driving) continue;
        voice('brush', t + 2.03*beat, -4, 0.078, -0.2, 0.41);
        voice('brush', t + 0.55*beat, 6, 0.034, 0.45, 0.14);
        voice('brush', t + 2.56*beat, 7, 0.03, -0.45, 0.13);
        if (lift) voice('pulse', t + 3.04*beat, -1, 0.045, 0, 0.43);
      }
    }

    let timer, next = ctx.currentTime + 0.065, index = 0;
    function ahead() {
      // Keep the musical grid after a long main-thread stall without queuing old phrases.
      while (next < ctx.currentTime) {
        next += 2*bar;
        index = (index+1) % cycle.length;
      }
      while (next < ctx.currentTime + 9) {
        phrase(index, next);
        next += 2*bar;
        index = (index+1) % cycle.length;
      }
    }
    function play() {
      if (timer === undefined) {
        ahead();
        timer = setInterval(ahead, 1100);
      }
      volume.gain.setTargetAtTime(0.24, ctx.currentTime, 0.09);
    }
    function stop(fade) {
      clearInterval(timer);
      timer = undefined;
      if (fade) volume.gain.setTargetAtTime(0, ctx.currentTime, 0.038);
    }
    const lastCue = new Map();
    function cue(name) {
      const at = ctx.currentTime + 0.012;
      if (at - (lastCue.get(name) ?? -10) < 1.8) return;
      if (name === 'storm' || name === 'strike') {
        const close = name === 'strike';
        voice('thunder', at, close ? 2 : -3, close ? 0.32 : 0.22, -0.45, 5.8);
        voice('thunder', at + 0.32, close ? -2 : -5, 0.18, 0.52, 5.8);
        if (close) voice('brush', at, -11, 0.16, 0.12, 0.49);
      } else if (name === 'idea' || name === 'throne') {
        const high = name === 'idea';
        const notes = high ? [73,76,83,85] : [57,64,71,73,76];
        notes.forEach((note, i) => {
          voice('glass', at + i * (high ? 0.105 : 0.195), note-72,
            (high ? 0.105 : 0.092) * (1-0.095*i), -0.52+i*0.28, 4.6, true);
        });
      } else return;
      lastCue.set(name, at);
    }
    return {play, stop, cue};
  }

  let context, bank, score, release, wanted = false, paused = false, generation = 0;
  function dispose() {
    clearTimeout(release);
    score?.stop(false);
    const previous = context;
    context = bank = score = undefined;
    if (previous?.close) previous.close().catch(() => {});
  }
  async function start() {
    const token = ++generation;
    clearTimeout(release);
    let timeout;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!context) context = new Audio();
      const ctx = context;
      await Promise.race([
        ctx.resume(),
        new Promise(resolve => { timeout = setTimeout(resolve, 2000); })
      ]);
      if (token !== generation || !wanted || paused) return false;
      if (ctx.state !== 'running') throw Error('Audio unavailable');
      if (!score) {
        bank ||= instruments(ctx);
        const sounds = await bank;
        if (token !== generation || !wanted || paused) return false;
        score = createScore(ctx, sounds);
        bank = undefined;
      }
      score.play();
      return true;
    } catch {
      if (token === generation) {
        wanted = false;
        dispose();
      }
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  window.ZeusAudio = Object.freeze({
    async enable() {
      wanted = true;
      paused = false;
      return start();
    },
    disable() {
      wanted = false;
      generation++;
      clearTimeout(release);
      if (!score || context.state !== 'running') return dispose();
      score.stop(true);
      release = setTimeout(dispose, 230);
    },
    cue(name) {
      if (wanted && !paused && context?.state === 'running') score?.cue(name);
    },
    pause() {
      paused = true;
      generation++;
      if (!wanted || !context) return;
      score?.stop(false);
      context.suspend().catch(() => {});
    },
    resume() {
      paused = false;
      return wanted ? start() : Promise.resolve(false);
    }
  });
})();
