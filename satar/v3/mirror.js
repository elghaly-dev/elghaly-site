/* Private front-camera mirror.
   No photo, no recording, no saving, no upload, no analytics, no network.
   Permission is requested only when the user taps the button. */
(function () {
  var mirrorStream = null;
  var mirrorWanted = false;
  var mirrorOpening = 0;

  function node(id) {
    if (typeof el === 'function') return el(id);
    return document.getElementById(id);
  }

  function text(key) {
    return (typeof T === 'function') ? T(key) : '';
  }

  function setMsg(value) {
    var n = node('mirrorMsg');
    if (n) n.textContent = value || '';
  }

  function stopTracks(stream) {
    if (!stream || !stream.getTracks) return;
    stream.getTracks().forEach(function (t) {
      try { t.stop(); } catch (e) {}
    });
  }

  function mirrorStop() {
    mirrorWanted = false;
    mirrorOpening += 1;
    stopTracks(mirrorStream);
    mirrorStream = null;
    var v = node('mirrorVideo');
    if (v) {
      v.srcObject = null;
      if (v.removeAttribute) v.removeAttribute('src');
    }
    var b = node('mirrorBox');
    if (b) b.style.display = 'none';
  }

  function mirrorOpen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMsg(text('mirrorUnavail'));
      return;
    }
    if (mirrorStream) {
      stopTracks(mirrorStream);
      mirrorStream = null;
    }
    mirrorWanted = true;
    var gen = ++mirrorOpening;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) {
      if (!mirrorWanted || gen !== mirrorOpening) {
        stopTracks(s);
        return;
      }
      s.getTracks().forEach(function (t) {
        if (t.kind !== 'video') t.stop();
      });
      mirrorStream = s;
      var v = node('mirrorVideo');
      if (v) {
        v.muted = true;
        v.playsInline = true;
        v.srcObject = s;
      }
      var b = node('mirrorBox');
      if (b) b.style.display = '';
      setMsg('');
    }).catch(function () {
      if (!mirrorWanted || gen !== mirrorOpening) return;
      setMsg(text('mirrorDenied'));
    });
  }

  function hook() {
    var btn = node('mirrorBtn');
    var closeBtn = node('mirrorCloseBtn');
    if (btn) btn.addEventListener('click', function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      mirrorOpen();
    });
    if (closeBtn) closeBtn.addEventListener('click', function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      mirrorStop();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) mirrorStop();
    });
    window.addEventListener('pagehide', mirrorStop);
    window.addEventListener('beforeunload', mirrorStop);
    window.addEventListener('freeze', mirrorStop);
    window.__satarMirror = {
      open: mirrorOpen,
      stop: mirrorStop,
      getStream: function () { return mirrorStream; },
      isWanted: function () { return mirrorWanted; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
