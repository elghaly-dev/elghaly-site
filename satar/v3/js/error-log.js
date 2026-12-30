// Problems Satar hit on this phone (P39). Loaded before every other script.
// Keeps the last 20 in localStorage 'satar-errors': time, message, file, line.
// Nothing is sent. A browser's message can quote what the person typed or saved
// (a JSON error does), so everything between double quotes is dropped first.
(function (root) {
  var KEY = 'satar-errors', MAX = 20, LEN = 200;
  function list() {
    try { var l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function clean(message) {
    return String(message || 'unknown').replace(/["\u201c][\s\S]*["\u201d]/, '"\u2026"').replace(/["\u201c][^\u2026]*$/, '"\u2026"').slice(0, LEN);
  }
  function add(message, file, line) {
    try {
      var l = list();
      l.push({ time: new Date().toISOString().slice(0, 16), message: clean(message), file: String(file || '').split(/[?#]/)[0].split('/').pop().slice(0, 60), line: Number(line) || 0 });
      localStorage.setItem(KEY, JSON.stringify(l.slice(-MAX)));
    } catch (e) {}
  }
  root.addEventListener('error', function (e) { if (e && e.message) add(e.message, e.filename, e.lineno); });
  root.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; add(r && r.message ? r.message : 'promise rejected', '', 0); });
  root.SatarErrors = { list: list };
})(typeof window !== 'undefined' ? window : this);
