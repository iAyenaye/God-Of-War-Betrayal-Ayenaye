
(() => {
  'use strict';
  const menu = document.querySelector('#gow-settings');
  const canvas = document.querySelector('#screen');
  const tabs = [...menu.querySelectorAll('[data-open]')];
  const scale = menu.querySelector('[data-scale]');
  const display = window.GOWDisplay;
  const counter = menu.querySelector('[data-fps-counter]');
  const fps = menu.querySelector('#gow-fps-mode');
  const status = menu.querySelector('[data-copy-status]');
  const prefsKey = 'gow-betrayal-settings-v1';
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(prefsKey)) || {}; } catch {}
  let pixels = prefs.scaling === 'pixel';
  let active = null, timer;
  function save() {
    try { localStorage.setItem(prefsKey, JSON.stringify({...prefs,scaling:pixels?'pixel':'smooth'})); } catch {}
  }
  function sync() {
    canvas.dataset.scaling = pixels ? 'pixel' : 'smooth';
    scale.textContent = pixels ? 'Pixel' : 'Smooth';
    const values = display.values;
    menu.querySelector('[data-display="0"]').textContent = values.resolution;
    const fullscreen = menu.querySelector('[data-display="1"]');
    fullscreen.textContent = values.fullscreen ? 'On' : 'Off';
    fullscreen.setAttribute('aria-pressed', String(values.fullscreen));
    fullscreen.disabled = !document.fullscreenEnabled;
    fps.value = values.fpsMode;
    counter.textContent = values.counter ? 'On' : 'Off';
    counter.setAttribute('aria-pressed', String(values.counter));
  }
  function panel(id) {
    active = id;
    window.GOWInputUI?.setOpen(!!id);
    for (const tab of tabs) {
      const selected = tab.dataset.open === id;
      tab.setAttribute('aria-expanded', String(selected));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    }
    status.textContent = '';
    schedule();
  }
  function hide() {
    clearTimeout(timer);
    const focusInside = menu.contains(document.activeElement);
    menu.hidden = true;
    panel(null);
    if (focusInside && !document.hidden) canvas.focus({preventScroll: true});
  }
  function schedule() {
    clearTimeout(timer);
    if (!menu.hidden && !active && !window.GOWInputUI?.editing()) {
      timer = setTimeout(() => {if (!active && !window.GOWInputUI?.editing()) hide();}, 2000);
    }
  }
  function wake() {
    if (window.GOWInputUI?.editing()) return;
    if (menu.hidden) sync();
    menu.hidden = false;
    schedule();
  }
  window.addEventListener('gow:layout-editor', hide);
  window.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') wake(); }, {capture: true, passive: true});
  // A touch must finish as a tap/click; a drag or swipe does not reveal the menu.
  window.addEventListener('click', event => {
    if (!event.detail && !event.pointerType) return;
    if (active) {
      const sheet = document.getElementById(`gow-${active}`);
      const path = event.composedPath();
      if (!path.includes(sheet) && !path.includes(menu.querySelector('.gow-ribbon'))) {
        hide();
        return;
      }
    }
    wake();
  }, {capture: true, passive: true});
  window.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') wake(); }, {capture: true, passive: true});
  window.addEventListener('gow:settings-activity', () => {if (!menu.hidden) wake();});
  window.addEventListener('gow:touch-tap', wake);
  menu.addEventListener('input', () => {if (!menu.hidden) wake();});
  document.addEventListener('visibilitychange', () => { if (document.hidden && !active) hide(); });
  document.addEventListener('fullscreenchange', sync);
  window.addEventListener('gow:display-change', sync);
  counter.addEventListener('click', () => { wake(); display.toggleCounter(); });
  fps.addEventListener('change', () => { wake(); display.setFpsMode(fps.value); });
  for (const tab of tabs) tab.addEventListener('click', () => { wake(); sync(); panel(active === tab.dataset.open ? null : tab.dataset.open); });
  scale.addEventListener('click', () => { pixels = !pixels; sync(); save(); });
  menu.querySelectorAll('[data-display]').forEach(btn => btn.addEventListener('click', () => { display.change(Number(btn.dataset.display)); sync(); }));
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.stopPropagation(); panel(null); canvas.focus({preventScroll:true}); }
    else if (!menu.hidden) wake();
  });
  // Keep scrolling a settings sheet usable without waking a hidden menu.
  menu.querySelectorAll('.gow-sheet').forEach(sheet => sheet.addEventListener('scroll', () => { if (!menu.hidden && !sheet.hidden) wake(); }, {passive: true}));
  for (const button of menu.querySelectorAll('[data-copy]')) button.addEventListener('click', async () => {
    const code = button.closest('.gow-tribute').querySelector('code');
    let copied = false;
    try { await navigator.clipboard.writeText(code.textContent); copied = true; } catch {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange(); range.selectNodeContents(code);
        sel.removeAllRanges(); sel.addRange(range);
        try { copied = document.execCommand('copy'); } catch {}
        if (copied) sel.removeAllRanges();
      }
    }
    if (active === 'cheers') status.textContent = copied ? 'Address copied.' : 'Select and copy the address shown.';
  });
  sync();
})();
