/* Numbered N93 WAVs and same-number K800i MIDI reference cues. */
(() => {
  'use strict';
  const root = new URL('audio/', document.currentScript.src);
  const cfg = globalThis.GowCombatAudio ?? {};
  const valid = n => Number.isInteger(n) && n >= 30 && n <= 40;
  const list = (value, fallback) => Array.isArray(value) ? [...new Set(value.filter(valid))] : fallback;
  const level = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
  const musicId = valid(cfg.music) ? cfg.music : 39;
  const musicLevel = level(cfg.musicVolume, .55);
  const referenceFormat = cfg.referenceFormat === 'mp3' ? 'mp3' : 'mid';
  const formatFor = key => cfg.useReference?.[key] === false ? 'wav' : referenceFormat;
  const route = (key, ids, volumeKey, defaultVolume) => [
    list(cfg[key], ids), level(cfg[volumeKey], defaultVolume), formatFor(key)
  ];
  const routes = {
    jump: route('jumps', [], 'jumpVolume', .50),
    ropeKick: route('ropeKicks', [], 'ropeKickVolume', .50),
    blades: route('bladeSwings', [36, 37], 'swingVolume', .50),
    magic: route('magicSwings', [34, 35], 'swingVolume', .50),
    cast: route('magicCasts', [34, 35], 'magicCastVolume', .50),
    bladeHit: route('bladeHits', [32, 33], 'hitVolume', .78),
    magicHit: route('magicHits', [33, 34], 'hitVolume', .78),
    box: route('boxMoves', [36], 'boxVolume', .72),
    finish: route('finishers', [38], 'finisherVolume', .62),
    game: route('gameCues', [40], 'gameCueVolume', .65)
  };
  const failedMedia = new Set(), blocked = new Set();
  const hosted = /^https?:$/.test(location.protocol);
  const seekMedia = (media, time) => { try { media.currentTime = time; } catch (_) {} };
  for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
    globalThis.addEventListener(event, e => {
      if (!e.isTrusted || e.repeat || (event === 'pointerdown' && e.pointerType !== 'mouse')) return;
      for (const retry of [...blocked]) retry();
    }, {capture: true, passive: true});
  }
  function voice(id, volume, format = 'wav', persistent = false) {
    let loops = 1, midi, media, clip, ticket = 0, wanted = false, offset = 0, useClip = hosted;
    const path = format === 'mp3' ? `reference/RP1-${id}.mp3` : `RP1-${id}.wav`;
    const url = new URL(path, root).href;
    function playMidi() {
      if (!wanted) return;
      const hex = globalThis.GowK800iMidi?.[id];
      midi ??= hex ? globalThis.GowMidpAudio?.create(2, hex, volume) : null;
      if (!midi) { wanted = false; return; }
      media?.pause();
      midi.seek(offset);
      midi.start(loops);
    }
    function playMedia() {
      if (!wanted) { blocked.delete(playMedia); return; }
      if (failedMedia.has(path)) { blocked.delete(playMedia); playMidi(); return; }
      if (!media) {
        media = new Audio();
        media.preload = 'auto';
        try { media.volume = volume; } catch (_) {}
        media.addEventListener('error', () => {
          blocked.delete(playMedia); failedMedia.add(path); playMidi();
        });
        media.addEventListener('ended', () => { wanted = false; offset = 0; });
        media.addEventListener('loadedmetadata', () => { if (offset) seekMedia(media, offset); });
        media.src = url;
      }
      blocked.delete(playMedia);
      const run = ++ticket;
      media.loop = loops < 0;
      if (media.ended || offset === 0) seekMedia(media, 0);
      media.play().catch(error => {
        if (!wanted || run !== ticket || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          if (persistent) blocked.add(playMedia); else wanted = false;
          return;
        }
        if (error.name === 'NotSupportedError' || media.error) failedMedia.add(path);
        playMidi();
      });
    }
    return {
      start(count = 1) {
        if (!volume) return;
        wanted = true; loops = count;
        if (format === 'mid') { playMidi(); return; }
        if (useClip) {
          clip ??= globalThis.GowMidpAudio?.createFile(url, volume, () => {
            useClip = false;
            playMedia();
          });
          if (clip) { clip.seek(offset); clip.start(loops); return; }
        }
        playMedia();
      },
      stop() {
        wanted = false; ++ticket; blocked.delete(playMedia);
        if (useClip && clip) clip.stop();
        media?.pause(); midi?.stop();
      },
      seek(time) {
        offset = Math.max(0, time);
        if (useClip && clip) clip.seek(offset);
        if (media) seekMedia(media, offset);
        midi?.seek(offset);
        return offset;
      },
      playing() {
        return wanted && (useClip && clip ? clip.playing() : blocked.has(playMedia) ||
          !!midi?.playing() || (!!media && !media.paused && !media.ended && !media.error));
      }
    };
  }
  // Separate reusable voices for music, native game cues and combat effects.
  const music = voice(musicId, musicLevel, formatFor('music'), true), banks = new Map();
  const playCue = (name, variant) => {
    const [ids, volume, format] = routes[name];
    if (!ids.length || volume === 0) return;
    let bank = banks.get(name);
    if (!bank) {
      bank = {index: 0, voices: ids.map(id => ({voices: [voice(id, volume, format)], index: 0, id}))};
      banks.set(name, bank);
    }
    const row = bank.voices[(variant ?? bank.index++) % bank.voices.length];
    let item = row.voices[row.index % 2];
    if (!item) { item = voice(row.id, volume, format); row.voices.push(item); }
    row.index++;
    item.stop(); item.seek(0); item.start(1);
  };
  function stopEffects() {
    for (const bank of banks.values()) for (const row of bank.voices) for (const item of row.voices) item.stop();
  }
  function stopAll() { music.stop(); music.seek(0); stopEffects(); }
  globalThis.addEventListener('pagehide', stopAll);
  globalThis.addEventListener('gowport:destroyed', stopAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopEffects(); });
  globalThis.GowFolderAudio = Object.freeze({
    create(id) {
      if (id !== 39) return null;
      return {start: music.start, stop: music.stop, close() { music.stop(); music.seek(0); }, playing: music.playing, seek: music.seek};
    },
    jump() { playCue('jump'); },
    ropeKick() { if (cfg.ropeKickEnabled === true) playCue('ropeKick'); },
    swing(kind) { playCue(kind === 'magic' ? 'magic' : 'blades'); },
    magicCast() { playCue('cast'); },
    finish() { playCue('finish'); },
    enemyHit(kind, variant) { playCue(kind === 'magic' ? 'magicHit' : 'bladeHit', variant); },
    boxMove() { playCue('box'); },
    gameCue() { playCue('game'); },
    stopAll
  });
})();
