// One-tap Paste, shared (redesign step 10). Moved out of satar-plus.js (#144)
// so the editions and the preview shell's Check sheet run the same code.
// The clipboard is read inside the button's click handler, never on load.
// Paste replaces the box, never checks by itself, and keeps at most 10,000
// characters (never splitting a surrogate pair).
(function (root) {
  'use strict';
  var MAX = 10000;
  // attach(box, opts) adds a Paste button and a status note right after box.
  // opts.t(key) gives the text for pasteBtn, pasteFallback, pasteEmpty and
  // pasteTruncated; opts.onChange() runs whenever the box changes (typing or
  // a paste); opts.buttonId, noteId, buttonClass and noteClass name the two
  // elements. Returns { button, note, relabel }.
  function attach(box, opts) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = opts.buttonId;
    if (opts.buttonClass) btn.className = opts.buttonClass;
    var note = document.createElement('p');
    note.id = opts.noteId;
    if (opts.noteClass) note.className = opts.noteClass;
    note.setAttribute('role', 'status');
    note.hidden = true;
    box.parentNode.insertBefore(btn, box.nextSibling);
    box.parentNode.insertBefore(note, btn.nextSibling);
    var seq = 0;
    function say(key) {
      note.textContent = key ? opts.t(key) : '';
      note.hidden = !key;
    }
    function relabel() { btn.textContent = opts.t('pasteBtn'); }
    function changed() { if (opts.onChange) opts.onChange(); }
    relabel();
    box.addEventListener('input', function () {
      seq++;
      say('');
      changed();
    });
    btn.addEventListener('click', function () {
      say('');
      var mine = ++seq;
      var clip;
      try { clip = navigator.clipboard; } catch (e) { say('pasteFallback'); return; }
      if (!clip || typeof clip.readText !== 'function') { say('pasteFallback'); return; }
      var p;
      try { p = clip.readText(); } catch (e) { say('pasteFallback'); return; }
      if (!p || typeof p.then !== 'function') { say('pasteFallback'); return; }
      p.then(function (text) {
        if (mine !== seq) return;
        text = String(text || '');
        if (!text.trim()) { say('pasteEmpty'); return; }
        var truncated = text.length > MAX;
        var out = truncated ? text.slice(0, MAX) : text;
        if (truncated && /[\uD800-\uDBFF]$/.test(out)) out = out.slice(0, -1);
        box.value = out;
        changed();
        say(truncated ? 'pasteTruncated' : '');
        try { box.focus(); } catch (e) {}
      }, function () {
        if (mine !== seq) return;
        say('pasteFallback');
      });
    });
    return { button: btn, note: note, relabel: relabel };
  }
  root.SatarPaste = { max: MAX, attach: attach };
})(typeof self !== 'undefined' ? self : this);
