/* Auto-lock: Satar locks again after it was hidden or not used for the time chosen in the
   Lock section. The choice is read and kept by pin-lock.js, loaded before this file; there is
   no Never. The page gives lockIsSet and lockAppNow. Nothing leaves the phone. */
(function () {
  'use strict';
  var Pin = window.SatarPin;
  if (!Pin || typeof window.lockAppNow !== 'function') return;
  var HIDDEN_K = 'satar-hidden-at'; // sessionStorage: this tab, not kept after it closes
  // Choosing a file can hide the page on a phone. "Immediately" waits up to 2 minutes for it to come back.
  var PICK_MS = 120000;
  var hiddenAt = null, lastActive = Date.now(), pickAt = 0;
  function secs() { return Pin.autoLockSeconds(localStorage); }
  function isOpen() {
    try { return window.lockIsSet() && !!sessionStorage.getItem('satar-unlocked') && !(window.SatarCash && window.SatarCash.needsUnlock()); } catch (e) { return false; }
  }
  function check(since) { if (isOpen() && Pin.autoLockDue(localStorage, since)) window.lockAppNow(); }
  function picking() { return pickAt !== 0 && Date.now() - pickAt < PICK_MS; }

  function hide() {
    hiddenAt = Date.now();
    // The phone may close a page in the background and load it again later, so the time is kept for this tab.
    try { sessionStorage.setItem(HIDDEN_K, String(hiddenAt)); } catch (e) {}
    if (secs() === 0 && !picking()) check(hiddenAt);
  }
  function show() {
    var since = hiddenAt, picked = secs() === 0 && picking();
    hiddenAt = null; pickAt = 0; lastActive = Date.now();
    try { sessionStorage.removeItem(HIDDEN_K); } catch (e) {}
    if (since !== null && !picked) check(since);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); else show(); });
  window.addEventListener('pagehide', hide);

  function filePick(at) { return function (e) { if (e.target && e.target.type === 'file') pickAt = at ? Date.now() : 0; }; }
  document.addEventListener('click', filePick(true), true);
  document.addEventListener('change', filePick(false), true);
  document.addEventListener('cancel', filePick(false), true);

  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      // Timers stop while the device sleeps, so the first touch after it checks before it counts as use.
      if (secs() !== 0) check(lastActive);
      lastActive = Date.now();
    }, { passive: true, capture: true });
  });
  setInterval(function () {
    // Immediately means when hidden, not while in use.
    if (!document.hidden && secs() !== 0) check(lastActive);
  }, 15000);

  var sel = document.getElementById('autoLockSel');
  if (sel) {
    sel.value = String(secs());
    sel.addEventListener('change', function () {
      Pin.autoLockSet(localStorage, parseInt(sel.value, 10));
      sel.value = String(secs());
      lastActive = Date.now();
    });
  }

  var before = null;
  try { before = sessionStorage.getItem(HIDDEN_K); sessionStorage.removeItem(HIDDEN_K); } catch (e) {}
  if (before !== null) check(parseInt(before, 10));
})();
