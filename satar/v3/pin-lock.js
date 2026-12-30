/* Satar app lock: the passcode check, on this phone only.
   New locks are stored as PBKDF2-HMAC-SHA256 with a random 16-byte salt made on
   this phone and 600000 iterations:  pbkdf2-sha256$600000$<salt b64>$<hash b64>
   Older locks (plain SHA-256 of "satar:" + passcode, or the "fb:" fallback)
   still open, and are rewritten in the new form at that unlock.
   This makes guessing a stolen lock value slow; the lock value itself encrypts nothing.
   With a 6-8 digit passcode the page encrypts the wallet, messages and notes with an
   AES-GCM key opened through encKey below. A 4-digit passcode stays guessable. No network, nothing leaves the phone.
   WebCrypto is used when the page is a secure context; otherwise the same
   algorithm runs in plain JavaScript (slower), so both give the same value. */
(function (root) {
  'use strict';
  var ITER = 600000;
  var ITER_MIN = 100000;
  var ITER_MAX = 2000000;
  var SALT_BYTES = 16;
  var KEY_BYTES = 32;
  var PREFIX = 'pbkdf2-sha256';

  // ---- encoding ----
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    var out = [], u = unescape(encodeURIComponent(s));
    for (var i = 0; i < u.length; i++) out.push(u.charCodeAt(i));
    return new Uint8Array(out);
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) {
    var s = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + B64[n >> 6 & 63] + B64[n & 63];
    }
    if (i < bytes.length) {
      var m = bytes[i] << 16 | ((i + 1 < bytes.length ? bytes[i + 1] : 0) << 8);
      s += B64[m >> 18 & 63] + B64[m >> 12 & 63] + (i + 1 < bytes.length ? B64[m >> 6 & 63] : '=') + '=';
    }
    return s;
  }
  // Strict canonical base64: padding at the end (at most two '='),
  // no trailing characters, re-encoding reproduces the input exactly.
  function unb64(s) {
    if (typeof s !== 'string' || !s.length || s.length - Math.floor(s.length / 4) * 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
    var out = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s[i]);
      if (s[i] === '=') break;
      if (v < 0) return null;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
    }
    var bytes = new Uint8Array(out);
    return b64(bytes) === s ? bytes : null;
  }
  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += ('0' + bytes[i].toString(16)).slice(-2);
    return s;
  }

  // ---- SHA-256 / HMAC / PBKDF2 in plain JavaScript (fallback) ----
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  var IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var W = new Int32Array(64);
  function compress(H, blk, off) {
    var i, t1, t2;
    for (i = 0; i < 16; i++) W[i] = blk[off + 4 * i] << 24 | blk[off + 4 * i + 1] << 16 | blk[off + 4 * i + 2] << 8 | blk[off + 4 * i + 3];
    for (i = 16; i < 64; i++) {
      var x = W[i - 15], y = W[i - 2];
      var s0 = (x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3);
      var s1 = (y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (i = 0; i < 64; i++) {
      t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  function sha256(msg) {
    var len = msg.length, padLen = ((len + 9 + 63) >> 6) << 6;
    var p = new Uint8Array(padLen);
    p.set(msg); p[len] = 0x80;
    var bits = len * 8;
    p[padLen - 4] = bits >>> 24; p[padLen - 3] = bits >>> 16 & 255; p[padLen - 2] = bits >>> 8 & 255; p[padLen - 1] = bits & 255;
    p[padLen - 5] = Math.floor(len / 0x20000000) & 255;
    var H = IV.slice();
    for (var off = 0; off < padLen; off += 64) compress(H, p, off);
    return words(H);
  }
  function words(H) {
    var out = new Uint8Array(32);
    for (var i = 0; i < 8; i++) { out[4 * i] = H[i] >>> 24; out[4 * i + 1] = H[i] >>> 16 & 255; out[4 * i + 2] = H[i] >>> 8 & 255; out[4 * i + 3] = H[i] & 255; }
    return out;
  }
  // PBKDF2-HMAC-SHA256 with the HMAC inner/outer states computed once.
  function pbkdf2js(pass, salt, iter, dkLen) {
    var key = pass.length > 64 ? sha256(pass) : pass;
    var ipad = new Uint8Array(64), opad = new Uint8Array(64), i, j;
    for (i = 0; i < 64; i++) { ipad[i] = (key[i] || 0) ^ 0x36; opad[i] = (key[i] || 0) ^ 0x5c; }
    var Hi = IV.slice(), Ho = IV.slice();
    compress(Hi, ipad, 0); compress(Ho, opad, 0);
    // One 32-byte message block after the pad block: 32 bytes data, 0x80, zeros, length (64+32)*8.
    var blk = new Uint8Array(64); blk[32] = 0x80; blk[62] = 0x03; blk[63] = 0x00;
    function finish(state, data32) {
      var H = state.slice(); blk.set(data32, 0); compress(H, blk, 0); return words(H);
    }
    function hmacFirst(msg) {
      var full = new Uint8Array(64 + msg.length); full.set(ipad); full.set(msg, 64);
      var inner = sha256(full);
      return finish(Ho, inner);
    }
    var out = new Uint8Array(dkLen), blocks = Math.ceil(dkLen / 32);
    for (var bi = 1; bi <= blocks; bi++) {
      var m = new Uint8Array(salt.length + 4); m.set(salt);
      m[salt.length] = bi >>> 24; m[salt.length + 1] = bi >>> 16 & 255; m[salt.length + 2] = bi >>> 8 & 255; m[salt.length + 3] = bi & 255;
      var u = hmacFirst(m), t = u.slice();
      for (j = 1; j < iter; j++) {
        u = finish(Ho, finish(Hi, u));
        for (i = 0; i < 32; i++) t[i] ^= u[i];
      }
      out.set(t.subarray(0, Math.min(32, dkLen - (bi - 1) * 32)), (bi - 1) * 32);
    }
    return out;
  }

  function subtle() {
    var c = root.crypto;
    var secure = typeof root.isSecureContext === 'undefined' ? true : root.isSecureContext;
    return (c && c.subtle && secure) ? c.subtle : null;
  }
  function pbkdf2(pass, salt, iter) {
    var s = subtle(), p = utf8(pass);
    if (s) {
      return s.importKey('raw', p, 'PBKDF2', false, ['deriveBits'])
        .then(function (k) { return s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, KEY_BYTES * 8); })
        .then(function (bits) { return new Uint8Array(bits); })
        .catch(function () { return pbkdf2js(p, salt, iter, KEY_BYTES); });
    }
    return Promise.resolve().then(function () { return pbkdf2js(p, salt, iter, KEY_BYTES); });
  }
  function randomSalt() {
    var c = root.crypto, s = new Uint8Array(SALT_BYTES);
    if (!c || !c.getRandomValues) throw new Error('no random source');
    c.getRandomValues(s);
    return s;
  }
  function same(a, b) {
    if (a.length !== b.length) return false;
    var d = 0;
    for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
  }

  // ---- the older formats, only to open them once and upgrade ----
  function legacyHash(pass) {
    var s = subtle();
    if (s) {
      return s.digest('SHA-256', utf8('satar:' + pass)).then(function (buf) { return hex(new Uint8Array(buf)); });
    }
    return Promise.resolve(hex(sha256(utf8('satar:' + pass))));
  }
  function legacyFb(pass) {
    var h1 = 5381, h2 = 52711, s = 'satar:' + pass;
    for (var i = 0; i < s.length; i++) {
      h1 = ((h1 * 33) ^ s.charCodeAt(i)) >>> 0;
      h2 = ((h2 * 33) ^ (s.charCodeAt(i) + 7)) >>> 0;
    }
    return 'fb:' + h1.toString(16) + ':' + h2.toString(16);
  }

  function make(pass, opts) {
    var iter = (opts && opts.iterations) || ITER;
    var salt = (opts && opts.salt) || randomSalt();
    return pbkdf2(pass, salt, iter).then(function (dk) { return [PREFIX, iter, b64(salt), b64(dk)].join('$'); });
  }
  function isCurrent(stored) { return typeof stored === 'string' && stored.indexOf(PREFIX + '$') === 0; }
  // Resolves { ok, upgrade }: upgrade is the new record to store when an older
  // lock opened (or when the iteration count is below the current one).
  // A stored count below 100000 or above 2000000 is not used: the lock
  // stays closed instead of running PBKDF2 with an out-of-range count.
  function verify(pass, stored) {
    if (typeof stored !== 'string' || !stored) return Promise.resolve({ ok: false });
    if (isCurrent(stored)) {
      var f = stored.split('$');
      var iter = /^\d+$/.test(f[1] || '') ? parseInt(f[1], 10) : NaN, salt = unb64(f[2] || '');
      if (f.length !== 4 || !(iter >= ITER_MIN && iter <= ITER_MAX) || !salt || salt.length !== SALT_BYTES) return Promise.resolve({ ok: false });
      return pbkdf2(pass, salt, iter).then(function (dk) {
        if (!same(b64(dk), f[3])) return { ok: false };
        if (iter >= ITER) return { ok: true };
        return make(pass).then(function (rec) { return { ok: true, upgrade: rec }; });
      });
    }
    var old = stored.indexOf('fb:') === 0 ? Promise.resolve(legacyFb(pass)) : legacyHash(pass);
    return old.then(function (h) {
      if (!same(h, stored)) return { ok: false };
      return make(pass).then(function (rec) { return { ok: true, upgrade: rec }; });
    });
  }

  // ---- encryption key export (spec C) ----
  // Derive an AES-GCM key from the passcode and a salt (base64). The salt must
  // be random and stored by the caller (the notes feature stores it as
  // 'satar-enc-salt'). This reuses the same PBKDF2 (600k, SHA-256, 32 bytes)
  // as the lock, but with a SEPARATE salt, so the encryption key is not the
  // same bytes as the lock hash. Returns Promise<CryptoKey|null>; null when
  // WebCrypto is unavailable (no secure context) — there is no AES-GCM in
  // plain JavaScript, so encryption is unavailable there.
  function encKey(pass, saltB64) {
    var salt = unb64(saltB64 || '');
    if (!salt || salt.length !== SALT_BYTES) return Promise.resolve(null);
    var s = subtle();
    if (!s) return Promise.resolve(null);
    return s.importKey('raw', utf8(pass), 'PBKDF2', false, ['deriveKey'])
      .then(function (k) { return s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: ITER }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); })
      .catch(function () { return null; });
  }
  function encSalt() { return b64(randomSalt()); }

  // ---- persisted guess backoff (shared by every edition's unlock) ----
  // The caller passes its storage; this file touches no storage itself.
  // After each wrong passcode the wait doubles (1s, 2s, 4s, ... capped at
  // 5 minutes). A correct passcode resets it. Corrupted counter data fails
  // closed: it waits the full cap rather than allowing unlimited guesses.
  var BACKOFF_K = 'satar-lock-backoff', BACKOFF_CAP = 300000;
  function backoffRead(storage) {
    var raw;
    try { raw = storage.getItem(BACKOFF_K); } catch (e) { return { corrupt: true }; }
    if (raw === null || raw === undefined) return { n: 0, until: 0 };
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o.n !== 'number' || typeof o.until !== 'number' || o.n < 0 || o.n > 1000 || !isFinite(o.n) || !isFinite(o.until)) return { corrupt: true };
      return o;
    } catch (e) { return { corrupt: true }; }
  }
  var corruptUntil = 0; // in-memory fallback deadline when storage is unwritable
  function lockoutWait(storage, now) {
    var o = backoffRead(storage), t = typeof now === 'number' ? now : Date.now();
    if (o.corrupt) {
      // Replace corrupt data with a capped cooldown that expires, instead
      // of locking out forever; remember it in memory if the write fails.
      if (corruptUntil && t >= corruptUntil) return 0;
      var until = corruptUntil > t ? corruptUntil : t + BACKOFF_CAP;
      try { storage.setItem(BACKOFF_K, JSON.stringify({ n: 20, until: until })); } catch (e) { corruptUntil = until; }
      return Math.max(0, Math.min(BACKOFF_CAP, until - t));
    }
    return Math.max(0, Math.min(BACKOFF_CAP, o.until - t));
  }
  function lockoutFail(storage, now) {
    var o = backoffRead(storage), t = typeof now === 'number' ? now : Date.now();
    var n = o.corrupt ? 20 : Math.min(o.n + 1, 1000);
    var wait = Math.min(BACKOFF_CAP, 1000 * Math.pow(2, Math.min(n - 1, 20)));
    try { storage.setItem(BACKOFF_K, JSON.stringify({ n: n, until: t + wait })); } catch (e) {}
    return wait;
  }
  function lockoutReset(storage) {
    try { storage.removeItem(BACKOFF_K); } catch (e) {}
  }
  // ---- auto-lock setting (shared by every edition) ----
  // Seconds after the app is hidden or left idle. Immediately (0) locks as
  // soon as the app is hidden. There is no Never choice. Missing, corrupt
  // or unreadable values fall back to 5 minutes, so a broken value can
  // never turn auto-lock off.
  var AUTOLOCK_K = 'satar-autolock', AUTOLOCK_DEFAULT = 300;
  function autoLockSeconds(storage) {
    var raw;
    try { raw = storage.getItem(AUTOLOCK_K); } catch (e) { return AUTOLOCK_DEFAULT; }
    if (raw === '0' || raw === '60' || raw === '300' || raw === '900') return parseInt(raw, 10);
    return AUTOLOCK_DEFAULT;
  }
  function autoLockSet(storage, seconds) {
    var v = (seconds === 0 || seconds === 60 || seconds === 300 || seconds === 900) ? seconds : AUTOLOCK_DEFAULT;
    try { storage.setItem(AUTOLOCK_K, String(v)); return storage.getItem(AUTOLOCK_K) === String(v); } catch (e) { return false; }
  }
  // Fail closed: an unknown start time counts as due.
  function autoLockDue(storage, since, now) {
    var secs = autoLockSeconds(storage);
    if (secs === 0) return true;
    if (typeof since !== 'number' || !isFinite(since)) return true;
    var t = typeof now === 'number' && isFinite(now) ? now : Date.now();
    return t - since >= secs * 1000;
  }
  var api = { make: make, verify: verify, isCurrent: isCurrent, encKey: encKey, encSalt: encSalt, ITERATIONS: ITER, lockoutWait: lockoutWait, lockoutFail: lockoutFail, lockoutReset: lockoutReset, autoLockSeconds: autoLockSeconds, autoLockSet: autoLockSet, autoLockDue: autoLockDue,
    _pbkdf2js: pbkdf2js, _sha256: sha256, _hex: hex, _utf8: utf8, _b64: b64, _unb64: unb64, _legacyFb: legacyFb };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SatarPin = api;
})(typeof window !== 'undefined' ? window : globalThis);
