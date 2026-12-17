(() => {
  'use strict';
  const screen = document.getElementById('screen');
  const stage = document.getElementById('display');
  const H = 320, ORIGINAL = 240, MAX = Math.floor(H * 24 / 9);
  const make = () => Object.assign(document.createElement('canvas'), {width: ORIGINAL, height: H});
  const surface = make(), frames = [make(), make()];
  const ctx = screen.getContext('2d', {alpha: false});
  const modes = ['Original','Auto','4:3','16:10','16:9','21:9'];
  const widths = [ORIGINAL,0,427,512,569,747];
  const fpsModes = ['original', '30', 'unlimited'];
  const fpsLabels = {original: 'Original', '30': '30 FPS', unlimited: 'Unlimited'};
  const CAP_PERIOD = 1000 / 30;
  // Blending software frames with different camera positions leaves double images
  // while scrolling. Present each complete frame on touch Firefox instead.
  const touchFirefox = /Firefox\//.test(navigator.userAgent) &&
    (/Android/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches);
  const counter = document.getElementById('gow-fps-counter');
  const store = 'gow-n93-display-v1';
  let aspect = 1, fpsMode = 'original', counterOn = false, targetWidth = ORIGINAL;
  let presentations = 0, sampledAt = 0, meterTimer = 0;
  const fpsLabel = () => fpsLabels[fpsMode];
  try {
    const p = JSON.parse(localStorage.getItem(store));
    if (Number.isInteger(p?.aspect) && p.aspect >= 0 && p.aspect < modes.length) aspect = p.aspect;
    if (fpsModes.includes(p?.fpsMode)) fpsMode = p.fpsMode;
    else if (p?.cap === -1) fpsMode = 'unlimited';
    counterOn = p?.counter === true;
  } catch {}
  let front = 0, raf = 0, deadline = 0, stamp = -Infinity;
  let duration = 40, scene = null, nextScene = null, blend = false, pending = false;
  const d = window.GOWDisplay = {
    surface, width: ORIGINAL, inset: 0, right: 0, state: 0, invalidated: true,
    worldWidth: ORIGINAL, worldOffset: 0, requestPaint: null,
    get directBackground() { return touchFirefox; },
    get requestedWidth() { return targetWidth; },
    get values() { return {resolution: modes[aspect], fpsMode, counter: counterOn, fullscreen: !!document.fullscreenElement}; },
    toggleCounter() {
      counterOn = !counterOn;
      save();
      syncCounter();
      changed();
    },
    label(i) {
      if (i === 0) return `Resolution: ${modes[aspect]}`;
      if (i === 1) return `Fullscreen: ${document.fullscreenElement ? 'ON' : 'OFF'}`;
      return fpsMode === '30' ? fpsLabel() : `FPS: ${fpsLabel()}`;
    },
    setFpsMode(mode) {
      if (!fpsModes.includes(mode) || mode === fpsMode) return;
      fpsMode = mode;
      resetQueue();
      syncCounter();
      save();
      changed();
      d.requestPaint?.();
    },
    change(i) {
      if (i === 1) { toggle(); return; }
      if (i === 0) aspect = (aspect + 1) % modes.length;
      if (i === 2) { d.setFpsMode(fpsModes[(fpsModes.indexOf(fpsMode) + 1) % fpsModes.length]); return; }
      save();
      changed();
      layout();
      d.requestPaint?.();
    },
    begin() {
      nextScene = null;
      d.worldWidth = ORIGINAL;
      if (targetWidth === d.width) return;
      // Keep the last good visible frame until the new geometry has painted.
      surface.width = targetWidth;
      if (!touchFirefox) for (const frame of frames) frame.width = targetWidth;
      d.width = targetWidth;
      d.inset = (d.width - ORIGINAL) >> 1;
      d.right = d.width - ORIGINAL - d.inset;
      d.invalidated = true;
      resetQueue();
    },
    markWorld(tile, level, x, y, moving) { nextScene = moving ? {tile,level,x,y} : null; },
    painted() {
      if (fpsMode === 'original') {
        // Present each engine paint as-is, with no added cap or interpolation.
        if (!document.hidden) blit(surface);
        return;
      }
      if (fpsMode === '30') {
        pending = true;
        wake();
        return;
      }
      if (touchFirefox || screen.width !== d.width || !nextScene) {
        resetQueue();
        blit(surface);
        return;
      }
      const now = performance.now(), dt = now - stamp;
      blend = !!(scene && nextScene && scene.tile === nextScene.tile &&
        scene.level === nextScene.level && dt >= 8 && dt < 110 &&
        Math.abs(scene.x-nextScene.x) <= 24 && Math.abs(scene.y-nextScene.y) <= 24);
      if (blend) duration = duration * .72 + dt * .28;
      else duration = 40;
      front ^= 1;
      const dest = frames[front].getContext('2d');
      dest.globalCompositeOperation = 'copy';
      dest.drawImage(surface, 0, 0);
      stamp = now;
      scene = nextScene;
      pending = true;
      wake();
    }
  };
  function save() {
    try { localStorage.setItem(store, JSON.stringify({aspect, fpsMode, counter: counterOn})); } catch {}
  }
  function changed() { window.dispatchEvent(new Event('gow:display-change')); }
  function syncCounter() {
    clearInterval(meterTimer);
    meterTimer = 0;
    counter.hidden = !counterOn;
    counter.textContent = '— FPS';
    presentations = 0;
    sampledAt = performance.now();
    if (!counterOn || document.hidden) return;
    meterTimer = setInterval(() => {
      const now = performance.now();
      counter.textContent = `${Math.round(presentations * 1000 / (now - sampledAt))} FPS`;
      presentations = 0;
      sampledAt = now;
    }, 1000);
  }
  async function toggle() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await stage.requestFullscreen(); }
    catch (error) { console.warn('Fullscreen unavailable.', error); }
  }
  function resetQueue() {
    if (raf) cancelAnimationFrame(raf);
    raf = deadline = 0;
    stamp = -Infinity;
    scene = null;
    pending = blend = false;
  }
  function fit() {
    const scale = Math.min(Math.max(1, stage.clientWidth) / screen.width, Math.max(1, stage.clientHeight) / H);
    screen.style.width = `${screen.width * scale}px`;
    screen.style.height = `${H * scale}px`;
  }
  function layout() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    const width = Math.max(ORIGINAL, Math.min(MAX, widths[aspect] || Math.floor(H * w / h)));
    if (width !== targetWidth) {
      targetWidth = width;
      d.requestPaint?.();
    }
    fit();
  }
  function blit(source, old, alpha = 1) {
    if (screen.width !== source.width) {
      screen.width = source.width;
      fit();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(old || source, 0, 0);
    if (old) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      ctx.drawImage(source, 0, 0);
      ctx.globalAlpha = 1;
    }
    if (meterTimer) presentations++;
  }
  function wake() {
    if (!raf && (pending || blend) && !document.hidden) raf = requestAnimationFrame(run);
  }
  function run(now) {
    raf = 0;
    if (document.hidden || !(pending || blend)) return;
    if (fpsMode === '30') {
      // Snap presentation to refresh ticks without falling to alternating 30/20 FPS
      // when a nominal 60 Hz browser jitters around its intended timestamp.
      if (now + 1 >= deadline) {
        blit(surface);
        pending = false;
        if (!deadline || now - deadline > CAP_PERIOD * 2) deadline = now;
        deadline += CAP_PERIOD * Math.max(1, Math.floor((now + 1 - deadline) / CAP_PERIOD) + 1);
      }
    } else {
      const alpha = blend ? Math.max(0, Math.min(1, (now-stamp)/duration)) : 1;
      blit(frames[front], alpha < 1 ? frames[front ^ 1] : null, alpha);
      pending = false;
      if (alpha >= 1) blend = false;
    }
    wake();
  }
  new ResizeObserver(layout).observe(stage);
  document.addEventListener('fullscreenchange', () => { layout(); d.requestPaint?.(); });
  document.addEventListener('visibilitychange', () => { deadline = 0; blend = false; syncCounter(); wake(); });
  window.addEventListener('keydown', e => {
    if (e.repeat || !(e.key === 'F11' || (e.altKey && e.code === 'Enter'))) return;
    e.preventDefault(); e.stopImmediatePropagation(); toggle();
  }, true);
  layout();
  syncCounter();
})();
