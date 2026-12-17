(() => {
  'use strict';
  const canvas = document.querySelector('#screen');
  const overlay = document.querySelector('#overlay');
  const status = document.querySelector('#status');
  function notice(message) {
    status.textContent = message;
    overlay.hidden = false;
  }
  window.addEventListener('gowport:destroyed', () => notice('Game closed. Reload the page to play again.'));
  try {
    if (!globalThis.gowResources || !Object.keys(globalThis.gowResources).length) {
      throw new Error('Missing game assets. Extract the entire ZIP and reopen index.html.');
    }
    if (typeof globalThis.main !== 'function') throw new Error('The game script did not load.');
    notice('Starting game…');
    globalThis.main([]);
    if (!globalThis.GOWPort) throw new Error('The game controls did not initialize.');
    status.textContent = 'Game started — use the keyboard or on-screen controls.';
    overlay.hidden = true;
    canvas.focus({preventScroll: true});
  } catch (error) {
    console.error(error);
    notice(`Could not start game: ${error?.message || error}`);
  }
})();
