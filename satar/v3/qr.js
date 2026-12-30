/* Code check and code maker. Everything runs on this phone, with no network:
   the camera picture, the photo you pick and the code you make never leave it,
   and nothing is saved.
   - Reads QR, Data Matrix, Aztec, PDF417, EAN-13/8, UPC-A/E, Code 128/39 and
     ITF: the browser's BarcodeDetector when it has one, else the vendored
     on-device readers (jsQR for QR, ZXing for the rest).
   - Checks what a code says on this phone: Wi-Fi (open/WEP = Dangerous), links
     through Satar's own message check (checkForward) plus look-alike Google /
     YouTube addresses, hidden "@" addresses, look-alike letters and short links.
     The stricter verdict wins. Nothing opens by itself: a link gets a verdict
     first, and only then an "Open link" button (never for a Dangerous one).
   - Makes QR codes for text, a link, Wi-Fi, a contact, a phone number, an email.
   The camera is asked for only when you tap "Scan with camera". If you say no,
   "Scan from a photo" still works. */
(function () {
  'use strict';

  // ---------- pure helpers (also used by tests/qr.test.mjs) ----------

  // Split a WIFI: payload into fields, honouring \ escapes (\; \, \: \\ \").
  function parseWifi(raw) {
    var s = String(raw || '');
    if (!/^WIFI:/i.test(s)) return null;
    var body = s.slice(5);
    var fields = {};
    var key = '', val = '', inKey = true;
    for (var i = 0; i < body.length; i++) {
      var c = body.charAt(i);
      if (c === '\\' && i + 1 < body.length) {
        var esc = body.charAt(++i);
        if (inKey) key += esc; else val += esc;
        continue;
      }
      if (inKey) {
        if (c === ':') { inKey = false; continue; }
        if (c === ';') { key = ''; continue; }
        key += c;
      } else if (c === ';') {
        fields[key.toUpperCase()] = val;
        key = ''; val = ''; inKey = true;
      } else {
        val += c;
      }
    }
    if (!inKey && key) fields[key.toUpperCase()] = val;
    if (!('S' in fields)) return null;
    var t = String(fields.T || '').toUpperCase();
    var type = t === 'WEP' ? 'WEP' : (t === '' || t === 'NOPASS') ? 'nopass' : 'WPA';
    var pass = type === 'nopass' ? '' : String(fields.P || '');
    return { ssid: fields.S, type: type, password: pass, hidden: /^true$/i.test(fields.H || '') };
  }

  function escapeWifi(v) {
    return String(v).replace(/([\\;,:"])/g, '\\$1');
  }

  function buildWifi(o) {
    var type = o.type === 'WEP' ? 'WEP' : o.type === 'nopass' ? 'nopass' : 'WPA';
    var out = 'WIFI:T:' + type + ';S:' + escapeWifi(o.ssid || '') + ';';
    if (type !== 'nopass') out += 'P:' + escapeWifi(o.password || '') + ';';
    if (o.hidden) out += 'H:true;';
    return out + ';';
  }

  // Returns the T() key of the problem, or '' when the input is fine.
  function wifiInputProblem(o) {
    if (!String(o.ssid || '').trim()) return 'wifiNeedName';
    if (o.type === 'nopass') return '';
    var p = String(o.password || '');
    if (!p) return 'wifiNeedPass';
    if (o.type === 'WPA' && p.length < 8) return 'wifiPassShort';
    return '';
  }

  function weakWifi(type) { return type === 'nopass' ? 'wifiOpenWarn' : type === 'WEP' ? 'wifiWepWarn' : ''; }
  // Extra lines under a Wi-Fi code (P27): T() keys, in order. raw is the decoded text.
  function wifiNotes(raw, w) {
    var out = [];
    if (/(?:^WIFI:|;)T:(?:SAE|WPA3)(?=;)/i.test(String(raw || ''))) out.push('wifiWpa3Note');
    if (w.type !== 'nopass') {
      var p = String(w.password || '');
      if (p.length < 12 || /^(.)\1+$/.test(p) || /^(?:password|qwerty|abcdef|12345)/i.test(p)) out.push('wifiWeakPass');
    }
    if (w.hidden) out.push('wifiHiddenNote');
    out.push('wifiTwin');
    return out;
  }

  // What a payment code asks for (P38): { to, amount } or null. Reads upi://pay, InstaPay and
  // other pay links, and the EMV merchant codes shops and banks print (text starting 000201).
  function payInfo(text) {
    var s = String(text || '').trim(), q = function (u, names) {
      for (var i = 0; i < names.length; i++) { var v = u.searchParams.get(names[i]); if (v) return v.slice(0, 80); }
      return '';
    };
    if (/^000201\d/.test(s)) {
      var tags = {}, i = 0;
      while (i + 4 <= s.length) {
        var len = Number(s.slice(i + 2, i + 4));
        if (!(len >= 0) || i + 4 + len > s.length) return null;
        tags[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + len); i += 4 + len;
      }
      return tags['59'] || tags['54'] || tags['53'] ? { to: tags['59'] || '', amount: tags['54'] || '' } : null;
    }
    var u; try { u = new URL(s); } catch (e) { return null; }
    var scheme = u.protocol.slice(0, -1).toLowerCase(), host = u.hostname.toLowerCase().replace(/^www\./, '');
    var web = scheme === 'http' || scheme === 'https';
    var amount = q(u, ['am', 'amount']);
    var to = q(u, ['pn', 'pa', 'payee', 'to', 'account']);
    if (scheme === 'upi' || scheme === 'instapay' || scheme === 'ipn') {
      if (q(u, ['pn']) && q(u, ['pa'])) to = q(u, ['pn']) + ' (' + q(u, ['pa']) + ')';
      return { to: to, amount: amount ? amount + (q(u, ['cu']) ? ' ' + q(u, ['cu']) : '') : '' };
    }
    if (web && host === 'ipn.eg') {
      var m = /^\/S\/([^/]+)\/([^/]+)/i.exec(u.pathname);
      return { to: m ? m[1] + '@' + m[2] : '', amount: amount };
    }
    if (web && /\/pay(?:ment)?\/?$/i.test(u.pathname) && amount) return { to: to || host, amount: amount };
    return null;
  }
  function encKey(type) { return type === 'nopass' ? 'wifiOpen' : type === 'WEP' ? 'wifiWep' : 'wifiWpa'; }

  // Only http(s) links ever get an Open button; tel:, sms:, intent:, javascript: never do.
  function openableUrl(text) {
    var s = String(text || '').trim();
    if (!/^https?:\/\/\S+$/i.test(s)) return '';
    try { var u = new URL(s); return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : ''; } catch (e) { return ''; }
  }

  // ----- link analysis (on this phone, no network) -----
  var RANK = { clear: 0, unknown: 1, danger: 2 };
  function stricter(a, b) { return RANK[b] > RANK[a] ? b : a; }

  // Link shorteners hide the real target.
  var SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'ow.ly', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 's.id', 'lnkd.in', 'buff.ly', 'bitly.com', 'shorte.st', 'adf.ly', 'v.gd', 'qrco.de', 'tiny.one', 'urlz.fr', 'bl.ink', 't.ly', 'shorturl.com', 'clck.ru', 'surl.li', 'u.to'];
  // Addresses that are Google's or YouTube's own.
  function isRealGoogle(host) {
    return /(^|\.)google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host) || /(^|\.)[a-z0-9-]+\.google$/.test(host) || host === 'about.google' ||
      /(^|\.)(googleapis|googleusercontent|gstatic|withgoogle|googleblog|gmail)\.com$/.test(host);
  }
  function isRealYouTube(host) {
    return /(^|\.)(youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com)$/.test(host) || host === 'youtu.be';
  }
  // Fold the usual look-alike tricks so "g00gle", "goog1e", "youtu-be" and
  // "y0utube" all read as the brand they imitate.
  function skeleton(host) {
    return host.replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/[1l|]/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b').replace(/[^a-z]/g, '');
  }

  // Brand look-alikes after folding: google, googie, g00gle, gooogle, gogle,
  // gmai1; youtube, y0utube, youtu-be, yutube, yotube, youtbe.
  var LOOKS_GOOGLE = /goo+g[li]e?|gogle|gma[il]l/;
  var LOOKS_YOUTUBE = /youtu|yutub|yotub|youtbe/;

  // Other brands people are tricked with. 'real' = the brand's own domains
  // (the host is that domain or ends with "." + it). 'skel' is tested on the
  // folded host; 'token' on each folded part of the host split at "." and "-"
  // (for short or common names, so "pineapple" is not read as Apple).
  // The full list is in docs/qr-lookalikes.md.
  var BRANDS = [
    { name: 'Facebook', skel: /fa?ce?bo+k/, real: ['facebook.com', 'fb.com', 'fb.me', 'fbcdn.net', 'messenger.com', 'm.me', 'meta.com'] },
    { name: 'Instagram', skel: /[il]nsta?gra?m/, real: ['instagram.com', 'cdninstagram.com', 'instagr.am', 'ig.me'] },
    { name: 'X (Twitter)', skel: /tw[il]t+er/, host: /(^|[.-])x[.-]?com([.-]|$)/, real: ['x.com', 'twitter.com', 't.co', 'twimg.com'] },
    { name: 'WhatsApp', skel: /wh?ats?ap+/, real: ['whatsapp.com', 'whatsapp.net', 'wa.me'] },
    { name: 'PayPal', skel: /paypa?l|pa[iy]pal/, real: ['paypal.com', 'paypal.me', 'paypalobjects.com'] },
    { name: 'Apple', token: /^(ap+le|ap+ie|aple)(id|store|pay|care|support|login)?$|^icl[o]+u?d$/, real: ['apple.com', 'icloud.com', 'apple.news', 'me.com', 'mzstatic.com'] },
    { name: 'Microsoft', skel: /m[il]cr?o?s?o?ft|mircosoft/, real: ['microsoft.com', 'microsoftonline.com', 'live.com', 'outlook.com', 'office.com', 'office365.com', 'hotmail.com', 'msn.com', 'bing.com', 'xbox.com', 'skype.com', 'azure.com', 'windows.net', 'sharepoint.com', 'onedrive.com'] }
  ];
  function under(host, list) {
    for (var i = 0; i < list.length; i++) if (host === list[i] || host.slice(-list[i].length - 1) === '.' + list[i]) return true;
    return false;
  }
  // Names of the brands this host imitates without being one of them.
  function brandLookalikes(host) {
    var sk = skeleton(host), parts = host.split(/[.-]/).map(skeleton), hit = [];
    BRANDS.forEach(function (b) {
      if (under(host, b.real)) return;
      var m = (b.skel && b.skel.test(sk)) || (b.host && b.host.test(host)) ||
        (b.token && parts.some(function (p) { return b.token.test(p); }));
      if (m) hit.push(b.name);
    });
    return hit;
  }

  // Returns { kind, reasons: [T keys], notes: [T keys], brands: [names], youtube?: {kind, id} }.
  function analyzeUrl(href) {
    var out = { kind: 'clear', reasons: [], notes: [], brands: [] };
    var u;
    try { u = new URL(href); } catch (e) { return out; }
    var host = u.hostname.toLowerCase().replace(/\.$/, '');
    var flag = function (kind, key) { out.kind = stricter(out.kind, kind); if (out.reasons.indexOf(key) < 0) out.reasons.push(key); };
    if (u.username || u.password) flag('danger', 'rUserinfo');
    var puny = host.split('.').some(function (l) { return l.indexOf('xn--') === 0; });
    var sk = skeleton(host);
    var realG = isRealGoogle(host), realY = isRealYouTube(host);
    if (!realG && !realY) {
      if (LOOKS_GOOGLE.test(sk)) flag('danger', 'rLookalikeG');
      if (LOOKS_YOUTUBE.test(sk)) flag('danger', 'rLookalikeY');
    }
    out.brands = brandLookalikes(host);
    if (out.brands.length) flag('danger', 'rLookalikeBrand');
    if (puny) flag(out.kind === 'danger' ? 'danger' : 'unknown', 'rPunycode');
    if (SHORTENERS.indexOf(host) >= 0 || SHORTENERS.indexOf(host.replace(/^www\./, '')) >= 0) flag('unknown', 'rShortener');
    if (realG) out.notes.push(/^(drive|docs|forms|sites)\.google\.com$/.test(host) ? 'noteRealDrive' : 'noteRealGoogle');
    if (realY) {
      out.notes.push('noteRealYouTube');
      var id = host === 'youtu.be' ? u.pathname.slice(1).split('/')[0]
        : /^\/shorts\//.test(u.pathname) ? u.pathname.split('/')[2]
        : u.searchParams.get('v');
      if (id) out.youtube = { kind: host === 'youtu.be' ? 'youtu.be' : /^\/shorts\//.test(u.pathname) ? 'shorts' : 'watch', id: id };
    }
    return out;
  }

  // What a decoded code is: wifi | url | phone | email | contact | product | text.
  function classify(text, format) {
    var s = String(text || '').trim();
    if (parseWifi(s)) return { type: 'wifi' };
    if (/^https?:\/\//i.test(s)) return { type: 'url' };
    if (/^tel:/i.test(s)) return { type: 'phone', value: s.slice(4) };
    if (/^mailto:/i.test(s)) return { type: 'email', value: s.slice(7).split('?')[0] };
    if (/^BEGIN:VCARD/i.test(s)) return { type: 'contact' };
    if (/^(EAN_13|EAN_8|UPC_A|UPC_E|ITF|ean_13|ean_8|upc_a|upc_e|itf)$/.test(format || '') && /^\d+$/.test(s)) return { type: 'product' };
    return { type: 'text' };
  }

  // ----- code maker payloads -----
  var GEN_TYPES = ['text', 'link', 'wifi', 'contact', 'phone', 'email'];
  function vcardEscape(v) { return String(v).replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n'); }
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var PHONE_RE = /^\+?[0-9][0-9 ()\-]{2,}$/;
  // Returns { payload } or { problem: T key }.
  function buildPayload(kind, f) {
    f = f || {};
    var cut = function (p) { return p.length > 1200 ? { problem: 'genTooLong' } : { payload: p }; };
    if (kind === 'text') { var t = String(f.text || ''); return t.trim() ? cut(t) : { problem: 'genNeedText' }; }
    if (kind === 'link') { var l = String(f.link || '').trim(); return openableUrl(l) ? cut(l) : { problem: 'genBadLink' }; }
    if (kind === 'wifi') { var w = wifiInputProblem(f); return w ? { problem: w } : cut(buildWifi(f)); }
    if (kind === 'phone') { var p = String(f.phone || '').trim(); return PHONE_RE.test(p) ? cut('tel:' + p.replace(/[ ()\-]/g, '')) : { problem: 'genBadPhone' }; }
    if (kind === 'email') {
      var e = String(f.email || '').trim();
      if (!EMAIL_RE.test(e)) return { problem: 'genBadEmail' };
      var subj = String(f.subject || '').trim();
      return cut('mailto:' + e + (subj ? '?subject=' + encodeURIComponent(subj) : ''));
    }
    if (kind === 'contact') {
      var name = String(f.name || '').trim(), ph = String(f.phone || '').trim(), em = String(f.email || '').trim();
      if (!name || (!ph && !em)) return { problem: 'genNeedContact' };
      if (ph && !PHONE_RE.test(ph)) return { problem: 'genBadPhone' };
      if (em && !EMAIL_RE.test(em)) return { problem: 'genBadEmail' };
      var v = 'BEGIN:VCARD\nVERSION:3.0\nN:;' + vcardEscape(name) + ';;;\nFN:' + vcardEscape(name) + '\n';
      if (ph) v += 'TEL:' + ph.replace(/[ ()\-]/g, '') + '\n';
      if (em) v += 'EMAIL:' + em + '\n';
      return cut(v + 'END:VCARD');
    }
    return { problem: 'genNeedText' };
  }

  // Run the page's own message check on `text` without touching the message box.
  // Returns { kind, html } where kind is danger | unknown | clear.
  function runLinkCheck(text, doc, win) {
    var fwd = doc.getElementById('fwd');
    var box = doc.getElementById('result');
    if (!fwd || !box || typeof win.checkForward !== 'function') return null;
    var keep = { v: fwd.value, cls: box.className, html: box.innerHTML, last: win.lastVerdictText };
    fwd.value = text;
    try {
      win.checkForward();
      var m = /\b(danger|unknown|clear)\b/.exec(box.className) || [];
      return { kind: m[1] || 'unknown', html: box.innerHTML };
    } finally {
      fwd.value = keep.v; box.className = keep.cls; box.innerHTML = keep.html; win.lastVerdictText = keep.last;
    }
  }

  var FORMATS = ['qr_code', 'data_matrix', 'aztec', 'pdf417', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];
  var FORMAT_NAMES = { qr_code: 'QR', data_matrix: 'Data Matrix', aztec: 'Aztec', pdf417: 'PDF417', ean_13: 'EAN-13', ean_8: 'EAN-8', upc_a: 'UPC-A', upc_e: 'UPC-E', code_128: 'Code 128', code_39: 'Code 39', itf: 'ITF',
    QR_CODE: 'QR', DATA_MATRIX: 'Data Matrix', AZTEC: 'Aztec', PDF_417: 'PDF417', EAN_13: 'EAN-13', EAN_8: 'EAN-8', UPC_A: 'UPC-A', UPC_E: 'UPC-E', CODE_128: 'Code 128', CODE_39: 'Code 39', ITF: 'ITF' };

  var api = { parseWifi: parseWifi, buildWifi: buildWifi, escapeWifi: escapeWifi, wifiInputProblem: wifiInputProblem, weakWifi: weakWifi, encKey: encKey, wifiNotes: wifiNotes, payInfo: payInfo, openableUrl: openableUrl, runLinkCheck: runLinkCheck,
    analyzeUrl: analyzeUrl, classify: classify, buildPayload: buildPayload, stricter: stricter, skeleton: skeleton, LOOKS_GOOGLE: LOOKS_GOOGLE, LOOKS_YOUTUBE: LOOKS_YOUTUBE, BRANDS: BRANDS, brandLookalikes: brandLookalikes, FORMATS: FORMATS, FORMAT_NAMES: FORMAT_NAMES, GEN_TYPES: GEN_TYPES };
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = api;
    return;
  }

  // ---------- page wiring ----------
  var stream = null, timer = null, gen = 0, detector = null, libs = {};

  function node(id) { return document.getElementById(id); }
  function t(k) { return (typeof T === 'function') ? T(k) : k; }
  function msg(k) { var n = node('qrMsg'); if (n) n.textContent = k ? t(k) : ''; }

  function loadLib(name, src) {
    if (window[name]) return Promise.resolve(window[name]);
    if (libs[name]) return libs[name];
    libs[name] = new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { window[name] ? ok(window[name]) : bad(new Error('lib')); };
      s.onerror = function () { libs[name] = null; bad(new Error('lib')); };
      document.head.appendChild(s);
    });
    return libs[name];
  }

  function getDetector() {
    if (detector !== null) return Promise.resolve(detector);
    if (!('BarcodeDetector' in window)) { detector = false; return Promise.resolve(false); }
    var p = window.BarcodeDetector.getSupportedFormats ? window.BarcodeDetector.getSupportedFormats() : Promise.resolve(['qr_code']);
    return p.then(function (f) {
      var use = FORMATS.filter(function (x) { return (f || []).indexOf(x) >= 0; });
      detector = use.length ? new window.BarcodeDetector({ formats: use }) : false;
      return detector;
    }, function () { detector = false; return false; });
  }

  function toCanvas(source, w, h) {
    var c = document.createElement('canvas');
    var scale = Math.min(1, 1600 / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, c.width, c.height);
    return { c: c, img: ctx.getImageData(0, 0, c.width, c.height) };
  }

  // ZXing on the same picture: every format, two binarizers.
  function zxingDecode(img) {
    return loadLib('ZXing', 'vendor/zxing.min.js').then(function (Z) {
      var lum = new Uint8ClampedArray(img.width * img.height);
      for (var i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (img.data[j] * 299 + img.data[j + 1] * 587 + img.data[j + 2] * 114) / 1000;
      var hints = new Map(); hints.set(Z.DecodeHintType.TRY_HARDER, true);
      var r = new Z.MultiFormatReader(); r.setHints(hints);
      var bins = [Z.HybridBinarizer, Z.GlobalHistogramBinarizer];
      for (var b = 0; b < bins.length; b++) {
        try {
          var res = r.decode(new Z.BinaryBitmap(new bins[b](new Z.RGBLuminanceSource(lum, img.width, img.height))));
          return { text: String(res.getText()), format: Z.BarcodeFormat[res.getBarcodeFormat()] };
        } catch (e) { /* not found with this binarizer */ }
      }
      return null;
    });
  }

  // Decode a video frame or an image. Resolves with { text, format } or null.
  function decode(source, w, h, quick) {
    return getDetector().then(function (d) {
      if (d) return d.detect(source).then(function (r) { return r && r[0] ? { text: String(r[0].rawValue || ''), format: r[0].format } : null; }, function () { return null; });
      var pic = toCanvas(source, w, h);
      return loadLib('jsQR', 'vendor/jsQR.js').then(function (jsQR) {
        var r = jsQR(pic.img.data, pic.img.width, pic.img.height, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) return { text: String(r.data), format: 'qr_code' };
        // Live camera frames: QR only (fast); photos: every format.
        return quick ? null : zxingDecode(pic.img);
      });
    });
  }

  function stopCamera() {
    gen++;
    if (timer) { clearTimeout(timer); timer = null; }
    if (stream && stream.getTracks) stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
    stream = null;
    var v = node('qrVideo'); if (v) v.srcObject = null;
    var b = node('qrCamBox'); if (b) b.style.display = 'none';
  }

  function startCamera() {
    clearResult();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg('qrNoCam'); return; }
    stopCamera();
    var mine = ++gen;
    var tries = 0;
    msg('qrAim');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (s) {
      if (mine !== gen) { s.getTracks().forEach(function (tr) { tr.stop(); }); return; }
      stream = s;
      var v = node('qrVideo');
      v.muted = true; v.playsInline = true; v.srcObject = s;
      node('qrCamBox').style.display = '';
      var p = v.play && v.play(); if (p && p.catch) p.catch(function () {});
      var tick = function () {
        if (mine !== gen) return;
        if (!v.videoWidth) { timer = setTimeout(tick, 200); return; }
        // Every 8th frame also tries every barcode format (slower).
        decode(v, v.videoWidth, v.videoHeight, (++tries % 8) !== 0).then(function (res) {
          if (mine !== gen) return;
          if (res && res.text) { stopCamera(); msg(''); show(res.text, res.format); } else timer = setTimeout(tick, 250);
        }, function () { if (mine === gen) timer = setTimeout(tick, 500); });
      };
      tick();
    }, function (e) {
      if (mine !== gen) return;
      msg(e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') ? 'qrNoCam' : 'qrDenied');
    });
  }

  function fromFile(file) {
    clearResult();
    stopCamera();
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        decode(img, img.naturalWidth, img.naturalHeight, false).then(function (res) {
          if (res && res.text) { msg(''); show(res.text, res.format); } else msg('qrNone');
        }, function () { msg('qrNone'); });
      };
      img.onerror = function () { msg('qrNone'); };
      img.src = String(reader.result || '');
    };
    reader.onerror = function () { msg('qrNone'); };
    reader.readAsDataURL(file);
  }

  function clearResult() {
    var o = node('qrOut'); if (o) o.style.display = 'none';
    ['qrText', 'qrVerdict', 'qrWifi', 'qrFormat', 'qrNotes'].forEach(function (id) { var n = node(id); if (n) { n.textContent = ''; n.className = n.id === 'qrFormat' ? 'note' : ''; } });
    var w = node('qrWifi'); if (w) w.style.display = 'none';
    var a = node('qrOpen'); if (a) { a.style.display = 'none'; a.removeAttribute('href'); }
    var no = node('qrNoOpen'); if (no) no.style.display = 'none';
  }

  function line(parent, labelKey, value) {
    var d = document.createElement('div');
    var b = document.createElement('b'); b.textContent = t(labelKey) + ' ';
    var s = document.createElement('span'); s.dir = 'auto'; s.textContent = value;
    d.appendChild(b); d.appendChild(s); parent.appendChild(d);
    return s;
  }

  // A verdict box in the page's own wording: Dangerous / Unknown / No known threats found.
  // A reason line; {brand} is filled with the imitated brand names.
  function reasonText(k, brands) { return t(k).replace(/\{brand\}/g, (brands || []).join(' / ')); }
  function verdictBox(box, kind, reasonKeys, brands) {
    var titles = { danger: 'vDanger', unknown: 'vUnknown', clear: 'vClear' };
    box.className = 'verdict ' + kind;
    box.textContent = '';
    var h = document.createElement('div'); h.textContent = t(titles[kind]); box.appendChild(h);
    reasonKeys.forEach(function (k) {
      var r = document.createElement('div');
      r.style.cssText = 'font-size:1rem;font-weight:normal;margin-top:6px;';
      r.textContent = reasonText(k, brands);
      box.appendChild(r);
    });
  }

  function para(box, key) {
    var p = document.createElement('p'); p.className = 'note'; p.textContent = t(key); box.appendChild(p);
  }

  function showPay(pay) {
    var box = node('qrWifi');
    box.textContent = '';
    line(box, 'payTo', pay.to || '?');
    if (pay.amount) line(box, 'payAmt', pay.amount);
    para(box, 'payWarn');
    box.style.display = '';
  }

  function showWifi(w, raw) {
    var box = node('qrWifi');
    box.textContent = '';
    var h = document.createElement('div'); h.style.fontWeight = 'bold'; h.textContent = t('wifiTitle');
    box.appendChild(h);
    line(box, 'wifiName', w.ssid + (w.hidden ? ' (' + t('wifiHidden') + ')' : ''));
    line(box, 'wifiEnc', t(encKey(w.type)));
    if (w.type === 'nopass') {
      line(box, 'wifiPassLbl', t('wifiNoPass'));
    } else {
      var d = document.createElement('div');
      var b = document.createElement('b'); b.textContent = t('wifiPassLbl') + ' ';
      var val = document.createElement('span'); val.dir = 'ltr'; val.id = 'qrWifiPass'; val.textContent = '••••••••';
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'small'; btn.id = 'qrWifiPassBtn'; btn.textContent = t('wifiShowPass');
      var shown = false;
      btn.addEventListener('click', function () {
        shown = !shown;
        val.textContent = shown ? w.password : '••••••••';
        btn.textContent = shown ? t('wifiHidePass') : t('wifiShowPass');
      });
      d.appendChild(b); d.appendChild(val); d.appendChild(document.createTextNode(' ')); d.appendChild(btn);
      box.appendChild(d);
    }
    wifiNotes(raw, w).forEach(function (k) { para(box, k); });
    box.style.display = '';
    // Open and WEP networks are Dangerous; password networks get no known threats.
    var warn = weakWifi(w.type);
    verdictBox(node('qrVerdict'), warn ? 'danger' : 'clear', [warn || 'wifiWpaOk']);
  }

  function show(text, format) {
    clearResult();
    node('qrOut').style.display = '';
    var fmt = node('qrFormat');
    if (fmt && format) fmt.textContent = t('qrFormat') + ' ' + (FORMAT_NAMES[format] || format);
    var c = classify(text, format);
    if (c.type === 'wifi') {
      // The raw payload holds the password: show the card only, password hidden.
      node('qrText').textContent = '';
      node('qrDecodedLbl').style.display = 'none';
      showWifi(parseWifi(text), text);
      return;
    }
    node('qrDecodedLbl').style.display = '';
    node('qrText').textContent = text;
    var notes = node('qrNotes');
    if (c.type === 'product') { notes.textContent = t('qrProduct'); notes.className = 'note'; }
    // Satar's own message check, then the address checks; the stricter wins.
    var r = runLinkCheck(text, document, window) || { kind: 'unknown', html: '' };
    var url = openableUrl(text);
    var a = url ? analyzeUrl(url) : { kind: 'clear', reasons: [], notes: [] };
    var pay = payInfo(text);
    if (pay) { showPay(pay); a = { kind: stricter(a.kind, 'unknown'), reasons: a.reasons.concat('payCheck'), notes: a.notes, brands: a.brands }; }
    var kind = stricter(r.kind, a.kind);
    var v = node('qrVerdict');
    if (a.reasons.length && kind !== r.kind) verdictBox(v, kind, a.reasons, a.brands);
    else {
      v.className = 'verdict ' + r.kind; v.innerHTML = r.html;
      a.reasons.forEach(function (k) { var d = document.createElement('div'); d.style.cssText = 'font-size:1rem;font-weight:normal;margin-top:6px;'; d.textContent = reasonText(k, a.brands); v.appendChild(d); });
    }
    if (a.notes.length) { notes.textContent = a.notes.map(t).join(' '); notes.className = 'note'; }
    if (!url) return;
    // The open button is for a clear verdict; unknown means check with the sender first.
    if (kind !== 'clear') { node('qrNoOpen').style.display = ''; return; }
    var link = node('qrOpen');
    link.href = url;
    link.style.display = '';
  }

  // ---------- code maker (drawn here, nothing uploaded or saved) ----------
  var GEN_FIELDS = { text: ['genTextBox'], link: ['genLinkBox'], wifi: ['genWifiBox'], contact: ['genNameBox', 'genPhoneBox', 'genEmailBox'], phone: ['genPhoneBox'], email: ['genEmailBox', 'genSubjectBox'] };
  function showGenFields() {
    var k = node('genType').value;
    ['genTextBox', 'genLinkBox', 'genWifiBox', 'genNameBox', 'genPhoneBox', 'genEmailBox', 'genSubjectBox'].forEach(function (id) {
      var n = node(id); if (n) n.style.display = GEN_FIELDS[k].indexOf(id) >= 0 ? '' : 'none';
    });
    node('genMsg').textContent = ''; node('genMsg').className = 'row';
    node('genCanvas').style.display = 'none';
  }

  function makeCode() {
    var kind = node('genType').value;
    var f = { text: node('genTextIn').value, link: node('genLinkIn').value, ssid: node('wifiSsid').value, type: node('wifiType').value, password: node('wifiPass').value,
      name: node('genNameIn').value, phone: node('genPhoneIn').value, email: node('genEmailIn').value, subject: node('genSubjectIn').value };
    var c = node('genCanvas');
    var out = node('genMsg');
    var res = buildPayload(kind, f);
    if (res.problem) { c.style.display = 'none'; out.className = 'row'; out.textContent = t(res.problem); return; }
    loadLib('qrcode', 'vendor/qrcode.js').then(function (qrcode) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      var q = qrcode(0, 'M');
      q.addData(res.payload, 'Byte');
      q.make();
      var n = q.getModuleCount(), quiet = 4, px = Math.max(4, Math.floor(288 / (n + quiet * 2)));
      c.width = c.height = (n + quiet * 2) * px;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#000000';
      for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) ctx.fillRect((k + quiet) * px, (r + quiet) * px, px, px);
      c.style.display = '';
      var warn = kind === 'wifi' ? weakWifi(f.type) : '';
      out.className = warn ? 'verdict danger' : 'row';
      out.textContent = t('genMade') + (warn ? ' ' + t(warn) : '');
    }, function () { out.className = 'row'; out.textContent = t('qrLibFail'); });
  }

  function hook() {
    if (!node('qrScanBtn')) return;
    node('qrScanBtn').addEventListener('click', function (e) { e.preventDefault(); startCamera(); });
    node('qrStopBtn').addEventListener('click', function (e) { e.preventDefault(); stopCamera(); msg(''); });
    node('qrUploadBtn').addEventListener('click', function (e) { e.preventDefault(); node('qrFile').click(); });
    node('qrFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      fromFile(f);
    });
    node('genType').addEventListener('change', showGenFields);
    node('genMakeBtn').addEventListener('click', function (e) { e.preventDefault(); makeCode(); });
    showGenFields();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopCamera(); });
    window.addEventListener('pagehide', stopCamera);
    window.__satarQr = { show: show, start: startCamera, stop: stopCamera, fromFile: fromFile, make: makeCode, api: api, getStream: function () { return stream; } };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
