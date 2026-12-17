/* Browser backend for the God Of War 1.4.62 MIDP media shim. No assets or dependencies. */
(() => {
  'use strict';
  if (globalThis.GowMidpAudio) return;
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const cache = new Map(), pending = new Set();
  let context, gesture = false, resumePending;

  function audioContext() {
    if (!context && Audio) {
      context = new Audio();
      context.addEventListener('statechange', flush);
    }
    return context;
  }
  function flush() {
    if (context && context.state === 'running') {
      for (const clip of pending) clip.activate();
    }
  }
  function unlock() {
    gesture = true;
    try {
      const ctx = audioContext();
      if (!ctx) return Promise.resolve(false);
      if (ctx.state === 'running') { flush(); return Promise.resolve(true); }
      // Do not reuse a blocked pre-gesture resume; trusted input calls resume again.
      return ctx.resume().then(() => { flush(); return ctx.state === 'running'; }, () => false);
    } catch (_) { return Promise.resolve(false); }
  }
  if (globalThis.addEventListener) {
    for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
      globalThis.addEventListener(event, e => {
        if (e.isTrusted && !e.repeat && (event !== 'pointerdown' || e.pointerType === 'mouse')) void unlock();
      },
        { capture: true, passive: true });
    }
  }

  function bytesFromHex(hex) {
    const data = new Uint8Array(hex.length / 2);
    for (let i = 0; i < data.length; i++) data[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return data;
  }
  function four(data, p, tag) {
    return p + 4 <= data.length && data[p] === tag.charCodeAt(0) &&
      data[p + 1] === tag.charCodeAt(1) && data[p + 2] === tag.charCodeAt(2) &&
      data[p + 3] === tag.charCodeAt(3);
  }
  function decoded(kind, hex, ctx) {
    const key = kind + ':' + hex;
    let result = cache.get(key);
    if (result) cache.delete(key);
    else {
      result = Promise.resolve().then(() => {
        const bytes = bytesFromHex(hex);
        if (kind === 1 && four(bytes, 0, 'RIFF') && four(bytes, 8, 'WAVE')) {
          return ctx.decodeAudioData(bytes.buffer);
        }
        if (kind === 2 && Offline && four(bytes, 0, 'MThd')) return renderMidi(parseMidi(bytes));
        return null;
      }).catch(() => {
        if (cache.get(key) === result) cache.delete(key);
        return null;
      });
    }
    cache.set(key, result);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    return result;
  }

  const fileBuffers = new Map();
  function decodedFile(url, ctx) {
    if (fileBuffers.has(url)) return fileBuffers.get(url);
    const task = fetch(url).then(response => {
      if (!response.ok) throw new Error(`Audio HTTP ${response.status}`);
      return response.arrayBuffer();
    }).then(bytes => ctx.decodeAudioData(bytes)).catch(() => {
      fileBuffers.delete(url);
      return null;
    });
    fileBuffers.set(url, task);
    return task;
  }

  class Clip {
    constructor(kind, hex, volume, onError) {
      this.onError = onError;
      this.volume = volume;
      this.kind = kind;
      this.hex = hex;
      this.offset = 0;
      this.ticket = 0;
      this.active = false;
    }
    start(loops) {
      if (this.active || this.closed || this.failed) return;
      try {
        const ctx = audioContext();
        if (!ctx) { this.fail(); return; }
        if (gesture && ctx.state !== 'running' && !resumePending) {
          resumePending = unlock();
          void resumePending.finally(() => { resumePending = undefined; });
        }
        this.active = true;
        this.loops = loops;
        const ticket = ++this.ticket;
        if (this.buffer) {
          pending.add(this);
          this.activate();
        } else {
          const load = this.kind === 3 ? decodedFile(this.hex, ctx) : decoded(this.kind, this.hex, ctx);
          load.then(buffer => {
            if (this.closed || ticket !== this.ticket) return;
            if (!buffer || !buffer.duration) { this.fail(); return; }
            this.buffer = buffer;
            pending.add(this);
            this.activate();
          });
        }
      } catch (_) { this.fail(); }
    }
    activate() {
      if (!this.active || this.source || !this.buffer || context.state !== 'running') return;
      pending.delete(this);
      try {
        const duration = this.buffer.duration;
        if (this.offset >= duration) this.offset = 0;
        const src = context.createBufferSource();
        this.source = src;
        src.buffer = this.buffer;
        src.loop = this.loops !== 1;
        const volume = context.createGain();
        volume.gain.value = this.volume;
        src.connect(volume);
        volume.connect(context.destination);
        this.began = context.currentTime + 0.005;
        this.end = this.loops < 0 ? Infinity : this.began + duration * this.loops - this.offset;
        src.onended = () => { if (this.source === src) this.finish(); };
        src.start(this.began, this.offset);
        if (this.loops > 1) src.stop(this.end);
      } catch (_) { this.fail(); }
    }
    fail() { this.cancel(); this.failed = true; this.onError?.(); }
    finish() { this.cancel(); this.offset = 0; }
    cancel() {
      ++this.ticket;
      pending.delete(this);
      this.active = false;
      const src = this.source;
      this.source = null;
      if (src) {
        src.onended = null;
        try { src.stop(); } catch (_) {}
        src.disconnect();
      }
    }
    playing() {
      if (this.source && context.currentTime >= this.end) this.finish();
      return this.active;
    }
    stop() {
      if (!this.playing()) return;
      if (this.source) {
        this.offset = (this.offset + Math.max(0, context.currentTime - this.began)) % this.buffer.duration;
      }
      this.cancel();
    }
    seek(seconds) {
      if (this.closed || this.failed) return 0;
      const run = this.playing();
      if (run) this.cancel();
      this.offset = this.buffer ? Math.min(seconds, this.buffer.duration) : seconds;
      const result = this.offset;
      if (run) this.start(this.loops);
      return result;
    }
    close() {
      this.cancel();
      this.closed = true;
      this.buffer = this.hex = null;
    }
  }

  // Standard MIDI Files 0/1, PPQN. Merge track events before applying tempo and channel state.
  function parseMidi(b) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const bad = () => { throw new Error('unsupported or invalid MIDI'); };
    if (b.length < 14 || !four(b, 0, 'MThd') || d.getUint32(4) < 6) bad();
    const format = d.getUint16(8), tracks = d.getUint16(10), ppqn = d.getUint16(12);
    if (format > 1 || !tracks || tracks > 32 || (format === 0 && tracks !== 1) || !ppqn || ppqn >= 32768) bad();
    let p = 8 + d.getUint32(4), end = 0, lastTick = 0, count = 0;
    const events = [];
    function byte() { if (p >= end) bad(); return b[p++]; }
    function dataByte() { const v = byte(); if (v & 128) bad(); return v; }
    function vlq() {
      let v = 0;
      for (let i = 0; i < 4; i++) {
        const x = byte(); v = v * 128 + (x & 127);
        if (!(x & 128)) return v;
      }
      bad();
    }
    for (let track = 0; track < tracks; track++) {
      if (p + 8 > b.length || !four(b, p, 'MTrk')) bad();
      end = p + 8 + d.getUint32(p + 4);
      if (end > b.length) bad();
      p += 8;
      let tick = 0, running = 0;
      while (p < end) {
        if (++count > 60000) bad();
        tick += vlq();
        let status = b[p];
        if (status >= 128) p++;
        else { if (!running) bad(); status = running; }
        if (status === 255) {
          running = 0;
          const meta = byte(), n = vlq();
          if (p + n > end) bad();
          if (meta === 81 && n === 3) {
            const tempo = (b[p] * 256 + b[p + 1]) * 256 + b[p + 2];
            if (!tempo) bad();
            events.push({tick, tempo});
          }
          if (meta === 47) break;
          p += n;
        } else if (status === 240 || status === 247) {
          running = 0;
          const n = vlq(); p += n;
          if (p > end) bad();
        } else if (status < 240) {
          running = status;
          const ch = status & 15, cmd = status >>> 4, key = dataByte();
          const val = cmd === 12 || cmd === 13 ? 0 : dataByte();
          if (cmd === 8 || cmd === 9 || cmd === 12 || (cmd === 11 && key === 7)) {
            events.push({tick, ch, cmd, key, val});
          }
        } else bad();
      }
      lastTick = Math.max(lastTick, tick);
      p = end;
    }
    events.sort((a, b) => a.tick - b.tick);
    const notes = [], open = new Map(), program = new Uint8Array(16), volume = new Uint8Array(16).fill(100);
    let sec = 0, tick = 0, tempo = 500000;
    for (const e of events) {
      sec += (e.tick - tick) * tempo / (ppqn * 1e6);
      tick = e.tick;
      if (e.tempo) tempo = e.tempo;
      else if (e.cmd === 12) program[e.ch] = e.key;
      else if (e.cmd === 11) volume[e.ch] = e.val;
      else {
        const id = e.ch * 128 + e.key;
        if (e.cmd === 9 && e.val) {
          if (notes.length >= 4096) bad();
          const note = {s: sec, e: null, key: e.key, program: program[e.ch],
            drum: e.ch === 9, gain: e.val * volume[e.ch] / (127 * 127)};
          notes.push(note);
          if (!open.has(id)) open.set(id, []);
          open.get(id).push(note);
        } else {
          const stack = open.get(id);
          if (stack && stack.length) stack.shift().e = sec;
        }
      }
    }
    const duration = sec + (lastTick - tick) * tempo / (ppqn * 1e6);
    if (!notes.length || !(duration > 0 && duration <= 120)) bad();
    return {notes, duration};
  }

  // Small procedural voices for this score, not a General MIDI instrument bank.
  function renderMidi({notes, duration}) {
    const rate = 32000;
    const ctx = new Offline(1, Math.max(1, Math.round(duration * rate)), rate);
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -12;
    master.ratio.value = 4;
    master.connect(ctx.destination);
    const noise = ctx.createBuffer(1, rate / 2, rate);
    const samples = noise.getChannelData(0);
    let rng = 787;
    for (let i = 0; i < samples.length; i++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) | 0;
      samples[i] = rng / 2147483648;
    }
    function osc(type, f, when, end, target, endFreq) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(f, when);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, end);
      o.connect(target); o.start(when); o.stop(end);
    }
    function drum(n) {
      const s = n.s, k = n.key;
      const kick = k === 35 || k === 36;
      const tom = [41,43,45,47,48,50,60,61,62,63,64,65,66].includes(k);
      const metal = [42,44,46,49,51,52,53,55,57,59,81].includes(k);
      const length = kick ? 0.18 : tom ? 0.14 : (k === 46 || k === 49 || k === 57) ? 0.32 : metal ? 0.09 : 0.115;
      const end = Math.min(s + length, duration);
      if (end <= s + 0.003) return;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime((kick ? 0.34 : metal ? 0.095 : 0.18) * n.gain, s + 0.002);
      g.gain.exponentialRampToValueAtTime(0.00001, end);
      g.connect(master);
      if (kick || tom) osc('sine', kick ? 150 : 125 + (k - 41) * 8, s, end, g, kick ? 42 : 85 + (k - 41) * 5);
      if (!kick && !tom) {
        const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
        src.buffer = noise; filter.type = metal ? 'highpass' : 'bandpass';
        filter.frequency.value = metal ? 5800 : (k === 38 || k === 40 ? 1600 : 700 + (k * 73) % 3900);
        filter.Q.value = metal ? 0.6 : 0.85;
        src.connect(filter); filter.connect(g); src.start(s, (k * 0.0137) % 0.16); src.stop(end);
        if (k === 38 || k === 40) osc('sine', 205, s, end, g, 115);
      }
    }
    function pitched(n) {
      const s = n.s;
      const off = Math.min(n.e === null ? duration : n.e, duration);
      if (off - s < 0.002 || n.gain <= 0) return;
      // [wave, lowpass Hz, attack, sustain fraction, release, gain]; program is zero-based.
      const voice = ({4: ['triangle', 2700, .008, .37, .08, .15],
        44: ['sawtooth', 1200, .007, .13, .06, .16], 47: ['triangle', 1700, .008, .25, .1, .22],
        49: ['sawtooth', 1300, .07, .8, .10, .11], 52: ['triangle', 1700, .055, .82, .1, .14],
        61: ['sawtooth', 1450, .032, .76, .07, .12], 62: ['square', 1250, .025, .72, .07, .10],
        119: ['triangle', 1000, .14, .9, .04, .15]})[n.program] || ['triangle', 2300, .015, .63, .06, .14];
      const [shape, cutoff, attack, sustain, release, amp] = voice;
      const end = Math.min(duration, off + release), f = 440 * 2 ** ((n.key - 69) / 12);
      const peak = s + Math.min(attack, (off - s) * 0.55);
      const env = ctx.createGain(), filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = Math.max(f * 1.2, cutoff);
      env.gain.setValueAtTime(0, s); env.gain.linearRampToValueAtTime(n.gain * amp, peak);
      env.gain.linearRampToValueAtTime(n.gain * amp * sustain, Math.min(off, peak + .12));
      env.gain.setValueAtTime(n.gain * amp * sustain, off);
      if (end > off) env.gain.linearRampToValueAtTime(0, end);
      filter.connect(env); env.connect(master);
      osc(shape, f, s, end, filter);
    }
    for (const n of notes) n.drum ? drum(n) : pitched(n);
    return ctx.startRendering();
  }

  globalThis.GowMidpAudio = Object.freeze({
    unlock,
    createFile(url, volume, onError) {
      return Audio ? new Clip(3, url, volume, onError) : null;
    },
    create(kind, hex, volume = 1) {
      if (!Audio || (kind !== 1 && (kind !== 2 || !Offline)) ||
          typeof hex !== 'string' || !hex.length || hex.length > 2 * 1024 * 1024 || (hex.length & 1)) return null;
      return new Clip(kind, hex, Math.min(1, Math.max(0, volume)));
    }
  });
})();
