/* Prayer times for Muslims and prayer hours for Christians, on this phone.
   - First run: the user picks "Muslim prayer times" or "Christian prayer hours
     (Agpeya)". Islamic editions start on Muslim, Christian editions on
     Christian; the user can switch here at any time. The choice is kept on
     this phone only (localStorage 'satar-faith') and is never sent anywhere.
   - Muslim: the five prayers, computed exactly as before (18° / 17°).
     On Islamic editions the page's own prayer code does this; on Christian
     editions this file carries an identical copy (tests compare the two).
   - Christian: the Agpeya hours from today's sunrise and sunset at the chosen
     place: Prime (1st hour, Baker) at sunrise, Terce (3rd), Sext (6th),
     None (9th), Vespers (11th, Ghroub), Compline (12th, Noum) at sunset, and
     the Midnight prayer at solar midnight. A day hour is (sunset - sunrise)/12.
     Optional: fixed clock times 06:00, 09:00, 12:00, 15:00, 17:00, 18:00, 00:00.
   - Third edition: Shacharit at sunrise, Mincha at solar noon, Maariv at
     sunset, all from the same solar() on this phone, no network; the weekly
     Shabbat begins at Friday sunset and ends at Saturday sunset + 42
     minutes. All of these are approximations, in the same "times are
     approximate" spirit as the Muslim method note and the Agpeya solar
     note. Prepared, not reachable from any button: it renders when
     localStorage 'satar-faith' holds the third value directly.
   - Same widget, the same next-time countdown, and opt-in reminders for both.
     Reminders use the phone's notifications, asked for only when the user taps
     "Remind me", and work while Satar is open. Nothing is sent anywhere. */
(function () {
  'use strict';

  // ---------- pure helpers (also used by tests) ----------

  // The offset to use for an event at minute `minUTC` of the date's UTC day:
  // a fixed number of minutes, or a function (per event, so a DST change is handled).
  function offsetAt(tz, minUTC) { return typeof tz === 'function' ? tz(minUTC) : tz; }

  // Per-event offset from this phone's own time zone, for the given local date.
  function phoneTz(dateObj) {
    var dayUTC = Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    return function (minUTC) { return -new Date(dayUTC + Math.round(minUTC) * 60000).getTimezoneOffset(); };
  }

  // Identical to the Islamic editions' computePrayerTimes (18° Fajr, 17° Isha,
  // Shafi'i Asr, -0.833° sunrise/sunset). `tzMin` is a fixed offset in minutes
  // or a per-event function. Returns "HH:MM" strings or null.
  function computeMuslim(dateObj, lat, lon, tzMin) {
    var r = solar(dateObj, lat, lon);
    if (!r) return null;
    var toTime = function (minUTC) { return fmt(minUTC + offsetAt(tzMin, minUTC)); };
    return { fajr: toTime(r.fajr), sunrise: toTime(r.rise), dhuhr: toTime(r.noon), asr: toTime(r.asr), maghrib: toTime(r.set), isha: toTime(r.isha) };
  }

  function solar(dateObj, lat, lon) {
    function toRad(d) { return d * Math.PI / 180; }
    function toDeg(r) { return r * 180 / Math.PI; }
    function norm360(x) { x %= 360; return x < 0 ? x + 360 : x; }
    var y = dateObj.getFullYear(), m = dateObj.getMonth(), d = dateObj.getDate();
    var JDN = Date.UTC(y, m, d, 12, 0, 0) / 86400000 + 2440587.5;
    var T = (JDN - 2451545.0) / 36525.0;
    var L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
    var Mr = toRad(M);
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr) + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) + 0.000289 * Math.sin(3 * Mr);
    var trueLong = L0 + C;
    var omega = 125.04 - 1934.136 * T;
    var lambda = trueLong - 0.00569 - 0.00478 * Math.sin(toRad(omega));
    var eps0 = 23 + (26 + ((21.448 - T * (46.815 + T * (0.00059 - T * 0.001813)))) / 60) / 60;
    var eps = eps0 + 0.00256 * Math.cos(toRad(omega));
    var epsR = toRad(eps), lamR = toRad(lambda);
    var decl = Math.asin(Math.sin(epsR) * Math.sin(lamR));
    var y2 = Math.tan(epsR / 2) * Math.tan(epsR / 2);
    var L0R = toRad(L0);
    var eqTime = 4 * toDeg(y2 * Math.sin(2 * L0R) - 2 * e * Math.sin(Mr) + 4 * e * y2 * Math.sin(Mr) * Math.cos(2 * L0R) - 0.5 * y2 * y2 * Math.sin(4 * L0R) - 1.25 * e * e * Math.sin(2 * Mr));
    var noonUTC = 720 - 4 * lon - eqTime;
    var latR = toRad(lat);
    function hourAngle(altDeg) {
      var altR = toRad(altDeg);
      var cosH = (Math.sin(altR) - Math.sin(latR) * Math.sin(decl)) / (Math.cos(latR) * Math.cos(decl));
      if (cosH < -1 || cosH > 1) return null;
      return toDeg(Math.acos(cosH));
    }
    var hSun = hourAngle(-0.833);
    var hFajr = hourAngle(-18);
    var hIsha = hourAngle(-17);
    var asrAlt = toDeg(Math.atan(1 / (1 + Math.tan(Math.abs(latR - decl)))));
    var hAsr = hourAngle(asrAlt);
    if (hSun === null || hFajr === null || hIsha === null || hAsr === null) return null;
    return { fajr: noonUTC - hFajr * 4, rise: noonUTC - hSun * 4, noon: noonUTC, asr: noonUTC + hAsr * 4, set: noonUTC + hSun * 4, isha: noonUTC + hIsha * 4 };
  }

  function toMin(t) { var p = String(t).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
  // Minutes -> "HH:MM", truncating seconds exactly as the original toTime did.
  function fmt(min) {
    var m = ((Math.floor(min) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  var AGPEYA = ['prime', 'terce', 'sext', 'none', 'vespers', 'compline', 'midnight'];
  var FIXED = { prime: '06:00', terce: '09:00', sext: '12:00', none: '15:00', vespers: '17:00', compline: '18:00', midnight: '00:00' };

  // Agpeya hours from the same sunrise / sunset / solar noon. Returns "HH:MM"
  // strings (in AGPEYA order) or null where the sun does not rise or set.
  function computeAgpeya(dateObj, lat, lon, tzMin, fixed) {
    if (fixed) return Object.assign({}, FIXED);
    var r = solar(dateObj, lat, lon);
    if (!r) return null;
    // The day hour comes from the two instants (UTC minutes), never from local
    // clock strings, so a DST change cannot stretch or shrink it.
    var hour = (r.set - r.rise) / 12;
    var at = function (minUTC) { return fmt(minUTC + offsetAt(tzMin, minUTC)); };
    return {
      prime: at(r.rise),
      terce: at(r.rise + 3 * hour),
      sext: at(r.rise + 6 * hour),
      none: at(r.rise + 9 * hour),
      vespers: at(r.rise + 11 * hour),
      compline: at(r.set),
      midnight: at(r.noon + 720)
    };
  }

  // Third edition, from the same solar() as the other two — no network, no
  // new source. Shacharit at sunrise, Mincha at solar noon, Maariv at
  // sunset. All approximations, like the Muslim method note and the Agpeya
  // solar note say for their own times.
  function computeJewish(dateObj, lat, lon, tzMin) {
    var r = solar(dateObj, lat, lon);
    if (!r) return null;
    var at = function (minUTC) { return fmt(minUTC + offsetAt(tzMin, minUTC)); };
    return { shacharit: at(r.rise), mincha: at(r.noon), maariv: at(r.set) };
  }

  // The weekly Shabbat for the week holding dateObj: it begins at Friday
  // sunset and ends at Saturday sunset + 42 minutes. On a Saturday the
  // Shabbat in progress is used (the Friday just gone to today); on any
  // other day the coming Friday to Saturday is used. Approximations, as above.
  function computeShabbat(dateObj, lat, lon, tzMin) {
    var y = dateObj.getFullYear(), m = dateObj.getMonth(), d = dateObj.getDate();
    var fri, sat;
    if (dateObj.getDay() === 6) {
      fri = new Date(y, m, d - 1);
      sat = new Date(y, m, d);
    } else {
      // Days until Friday, without a modulo: 5 - dow is -1..5, and a
      // negative value wraps forward a week.
      var addFri = 5 - dateObj.getDay();
      if (addFri < 0) addFri += 7;
      fri = new Date(y, m, d + addFri);
      sat = new Date(y, m, d + addFri + 1);
    }
    var rFri = solar(fri, lat, lon), rSat = solar(sat, lat, lon);
    if (!rFri || !rSat) return null;
    var at = function (minUTC) { return fmt(minUTC + offsetAt(tzMin, minUTC)); };
    return { start: at(rFri.set), end: at(rSat.set + 42) };
  }

  var MUSLIM_ROWS = [['fajr', 'mFajr'], ['sunrise', 'mSunrise'], ['dhuhr', 'mDhuhr'], ['asr', 'mAsr'], ['maghrib', 'mMaghrib'], ['isha', 'mIsha']];
  var AGPEYA_ROWS = [['prime', 'aPrime'], ['terce', 'aTerce'], ['sext', 'aSext'], ['none', 'aNone'], ['vespers', 'aVespers'], ['compline', 'aCompline'], ['midnight', 'aMidnight']];
  var JEWISH_ROWS = [['shacharit', 'jShacharit'], ['mincha', 'jMincha'], ['maariv', 'jMaariv']];
  var REMIND_SKIP = { sunrise: 1 };

  // The next row after nowMin, wrapping to tomorrow's first. Midnight (00:00)
  // counts as the end of today.
  function nextRow(times, rows, nowMin) {
    var best = null;
    for (var i = 0; i < rows.length; i++) {
      var k = rows[i][0];
      var m = toMin(times[k]);
      if (k === 'midnight' && m < 360) m += 1440;
      if (m > nowMin && (best === null || m < best.min)) best = { key: k, label: rows[i][1], min: m };
    }
    if (best) return { key: best.key, label: best.label, inMin: best.min - nowMin, tomorrow: false };
    var first = rows[0];
    return { key: first[0], label: first[1], inMin: toMin(times[first[0]]) + 1440 - nowMin, tomorrow: true };
  }

  var FAITH_KEY = 'satar-faith';
  var FIXED_KEY = 'satar-agpeya-fixed';
  var REMIND_KEY = 'satar-remind';
  function readStore(storage, k) { try { return storage.getItem(k); } catch (e) { return null; } }
  function writeStore(storage, k, v) { try { storage.setItem(k, v); return true; } catch (e) { return false; } }
  // The faith in force: the user's stored choice, else the edition default.
  function currentFaith(storage, editionDefault, allowed) {
    var v = readStore(storage, FAITH_KEY);
    if (v && allowed.indexOf(v) >= 0) return v;
    return editionDefault;
  }

  var api = { phoneTz: phoneTz, computeMuslim: computeMuslim, computeAgpeya: computeAgpeya, computeJewish: computeJewish, computeShabbat: computeShabbat, nextRow: nextRow, currentFaith: currentFaith, AGPEYA: AGPEYA, FIXED: FIXED, MUSLIM_ROWS: MUSLIM_ROWS, AGPEYA_ROWS: AGPEYA_ROWS, JEWISH_ROWS: JEWISH_ROWS, FAITH_KEY: FAITH_KEY };
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = api;
    return;
  }

  // ---------- page wiring ----------
  var section = document.getElementById('hoursSection');
  if (!section) return;
  var EDITION_DEFAULT = section.getAttribute('data-faith-default') === 'muslim' ? 'muslim' : 'christian';
  var ALLOWED = (section.getAttribute('data-faiths') || 'muslim christian').split(' ');
  var HAS_PAGE_PRAYER = typeof window.computePrayerTimes === 'function' && !!document.getElementById('prayerSection');

  function node(id) { return document.getElementById(id); }
  function t(k) { return (typeof T === 'function') ? T(k) : k; }
  function faith() { return currentFaith(window.localStorage, EDITION_DEFAULT, ALLOWED); }
  function fixedOn() { return readStore(window.localStorage, FIXED_KEY) === '1'; }
  function remindOn() { return readStore(window.localStorage, REMIND_KEY) === '1'; }

  // Place: the Islamic editions' own inputs when present, else this widget's.
  function placeInputs() {
    return HAS_PAGE_PRAYER ? { lat: node('pLat'), lon: node('pLon') } : { lat: node('hLat'), lon: node('hLon') };
  }
  function todayTz() {
    var d = new Date();
    return { d: d, tz: -new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).getTimezoneOffset(), tzFn: phoneTz(d) };
  }

  var lastTimes = null, lastRows = null, remindedFor = '';

  function computeNow() {
    var p = placeInputs();
    var lat = parseFloat(p.lat && p.lat.value), lon = parseFloat(p.lon && p.lon.value);
    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    lat = (Math.round(lat * 100) / 100 || 0); lon = (Math.round(lon * 100) / 100 || 0);
    var now = todayTz();
    var f = faith();
    // Islamic editions keep their own Muslim method (e.g. the Urdu edition's
    // Asr); the shared copy is used only where the page has none.
    var muslim = HAS_PAGE_PRAYER ? window.computePrayerTimes : computeMuslim;
    var times, rows, shabbat = null;
    if (f === 'christian') {
      times = computeAgpeya(now.d, lat, lon, now.tzFn, fixedOn());
      rows = AGPEYA_ROWS;
    } else if (f === 'jewish') {
      times = computeJewish(now.d, lat, lon, now.tzFn);
      rows = JEWISH_ROWS;
      shabbat = computeShabbat(now.d, lat, lon, now.tzFn);
    } else {
      times = muslim(now.d, lat, lon, now.tzFn);
      rows = MUSLIM_ROWS;
    }
    return { faith: f, times: times, rows: rows, shabbat: shabbat, lat: lat, lon: lon, tz: now.tz, d: now.d };
  }

  function renderTable(r) {
    var tbl = node('hTable'), next = node('hNext');
    tbl.textContent = ''; next.textContent = '';
    lastTimes = r && r.times; lastRows = r && r.rows;
    if (!r || !r.times) return;
    var now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    var n = nextRow(r.times, r.rows, nowMin);
    r.rows.forEach(function (row) {
      var tr = document.createElement('tr');
      if (row[0] === n.key && !n.tomorrow) tr.className = 'next';
      var a = document.createElement('td'); a.className = 't'; a.textContent = t(row[1]);
      var b = document.createElement('td'); b.textContent = r.times[row[0]]; b.dir = 'ltr';
      tr.appendChild(a); tr.appendChild(b); tbl.appendChild(tr);
    });
    // The third edition adds its weekly Shabbat lines under the daily rows.
    // They are display lines, not daily times, so nextRow above never uses
    // them — the next-time countdown still runs on the three daily rows.
    if (r.shabbat) {
      [['jShabbatStart', r.shabbat.start], ['jShabbatEnd', r.shabbat.end]].forEach(function (s) {
        var tr = document.createElement('tr');
        var a = document.createElement('td'); a.className = 't'; a.textContent = t(s[0]);
        var b = document.createElement('td'); b.textContent = s[1]; b.dir = 'ltr';
        tr.appendChild(a); tr.appendChild(b); tbl.appendChild(tr);
      });
    }
    next.textContent = t('hNext') + ' ' + t(n.label) + ' — ' + (n.tomorrow ? t('hTomorrow') : t('hIn') + ' ' + n.inMin + ' ' + t('hMin')) + '.';
  }


  // Home prayer card: today's times + the next-prayer countdown on the home
  // screen. Reads the same computed times as the prayer table (lastTimes /
  // lastRows, set by showFaith / renderTable) — no new prayer calculation.
  // Muslim shows the five prayers; Christian shows the Agpeya hours; the
  // third edition shows its three daily times.
  // When no location was picked by the user yet (GPS / typed numbers /
  // the phone's area), no times show and the card says so (ptSetLoc).
  function updatePrayerCard() {
    var next = node('prayerCardNext'), times = node('prayerCardTimes'), loc = node('prayerCardLoc');
    if (!next || !times) return;
    if (!lastTimes || !lastRows) { next.textContent = ''; times.textContent = ''; if (loc) loc.textContent = t('ptSetLoc'); return; }
    var now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    var n = nextRow(lastTimes, lastRows, nowMin);
    next.textContent = t('hNext') + ' ' + t(n.label) + ' — ' + (n.tomorrow ? t('hTomorrow') : t('hIn') + ' ' + n.inMin + ' ' + t('hMin')) + '.';
    var rows = lastRows.filter(function (row) { return row[0] !== 'sunrise'; });
    times.textContent = rows.map(function (row) { return t(row[1]) + ' ' + lastTimes[row[0]]; }).join(' · ');
    if (loc) {
      var saved = null;
      try { saved = JSON.parse(readStore(window.localStorage, 'satar-loc') || 'null'); } catch (e) {}
      var userLoc = sessionGps || (HAS_PAGE_PRAYER && window.placeSrc === 'gps') || (saved && isFinite(saved.lat) && isFinite(saved.lon) && saved.src === 'manual');
      loc.textContent = userLoc ? '' : t('ptSetLoc');
    }
  }

  function showFaith() {
    var f = faith();
    var chosen = readStore(window.localStorage, FAITH_KEY) !== null;
    ['hPickMuslim', 'hPickChristian'].forEach(function (id) {
      var b = node(id); if (!b) return;
      var on = (id === 'hPickMuslim') === (f === 'muslim');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('on', on);
    });
    var pick = node('hPick'); if (pick) pick.classList.toggle('first-run', !chosen);
    var agOpts = node('hAgpeyaOpts'); if (agOpts) agOpts.style.display = f === 'christian' ? '' : 'none';
    var fx = node('hFixed'); if (fx) fx.checked = fixedOn();
    var church = node('hChurch'); if (church) church.style.display = f === 'christian' ? '' : 'none';
    var thirdNote = node('hThirdNote'); if (thirdNote) thirdNote.style.display = f === 'jewish' ? '' : 'none';
    var mosque = node('hMosque'); if (mosque) mosque.style.display = f === 'muslim' && !HAS_PAGE_PRAYER ? '' : 'none';
    if (HAS_PAGE_PRAYER) {
      // Islamic editions: their own Muslim widget shows for Muslim; the shared
      // table shows for Christian. Place inputs stay shared.
      var pt = node('pTable'), pn = node('pNext');
      ['pTable', 'pNext', 'pSpeakBtn', 'pAdhanBtn', 'pAdhanMsg'].forEach(function (id) { var x = node(id); if (x) x.style.display = f === 'muslim' ? '' : 'none'; });
      document.querySelectorAll('#prayerSection [data-t="pAdhanTmp"], #prayerSection [data-t="pMethod"], #prayerSection [data-t="pMosque"]').forEach(function (x) { x.style.display = f === 'muslim' ? '' : 'none'; });
      // The adhan voice picker belongs to the Muslim edition too.
      var av = node('adhanVoice'); if (av && av.parentNode) av.parentNode.style.display = f === 'muslim' ? '' : 'none';
      node('hTable').style.display = f === 'christian' || f === 'jewish' ? '' : 'none';
      node('hNext').style.display = f === 'christian' || f === 'jewish' ? '' : 'none';
      // Faith split: the other edition's live sections and home nav tiles are
      // hidden, not greyed out. Music, radio, news and the rest stay shared
      // in both editions. The #hPick buttons stay visible in both: they are
      // the switcher (Settings offers the same choice).
      var live = { quranSection: 'muslim', azharSection: 'muslim', churchSection: 'christian' };
      Object.keys(live).forEach(function (id) {
        var s = node(id);
        if (s) s.style.display = live[id] === f ? '' : 'none';
        document.querySelectorAll('a[href="#' + id + '"]').forEach(function (a) { a.style.display = live[id] === f ? '' : 'none'; });
      });
      if (pt && pn && f === 'muslim' && typeof window.calcPrayer === 'function') window.calcPrayer();
    }
    var r = computeNow();
    if (!HAS_PAGE_PRAYER || f === 'christian' || f === 'jewish') renderTable(r);
    else { lastTimes = r && r.times; lastRows = r && r.rows; }
    var place = node('hPlaceText');
    if (place && r) place.textContent = r.lat.toFixed(2) + ', ' + r.lon.toFixed(2) + ' (UTC' + (r.tz >= 0 ? '+' : '') + (r.tz / 60) + ')';
    var date = node('hDateText');
    if (date) { var d = new Date(); date.textContent = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
    updatePrayerCard();
    showRemind();
  }

  function choose(f) {
    if (ALLOWED.indexOf(f) < 0) return;
    writeStore(window.localStorage, FAITH_KEY, f);
    showFaith();
  }

  // Islamic editions: never sound the adhan on its own while Christian is chosen.
  if (HAS_PAGE_PRAYER && typeof window.playAdhan === 'function') {
    var pagePlayAdhan = window.playAdhan;
    window.playAdhan = function () { return faith() === 'muslim' ? pagePlayAdhan.apply(this, arguments) : false; };
  }

  // ---------- opt-in reminders (same for both) ----------
  function showRemind() {
    var b = node('hRemindBtn');
    if (b) b.textContent = remindOn() ? t('rmOff') : t('rmOn');
  }
  function toggleRemind() {
    var msg = node('hRemindMsg');
    if (remindOn()) { writeStore(window.localStorage, REMIND_KEY, '0'); msg.textContent = ''; showRemind(); return; }
    var turnOn = function () { writeStore(window.localStorage, REMIND_KEY, '1'); msg.textContent = t('rmNote'); showRemind(); };
    if (!('Notification' in window)) { turnOn(); msg.textContent = t('rmDenied'); return; }
    if (Notification.permission === 'granted') { turnOn(); return; }
    if (Notification.permission === 'denied') { msg.textContent = t('rmDenied'); return; }
    Notification.requestPermission().then(function (p) {
      if (p === 'granted') turnOn(); else msg.textContent = t('rmDenied');
    }, function () { msg.textContent = t('rmDenied'); });
  }
  function remindCheck() {
    if (!remindOn() || !lastTimes || !lastRows) return;
    var now = new Date();
    var hhmm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    for (var i = 0; i < lastRows.length; i++) {
      var k = lastRows[i][0];
      if (REMIND_SKIP[k] || lastTimes[k] !== hhmm) continue;
      var mark = now.toDateString() + ' ' + k;
      if (remindedFor === mark) return;
      remindedFor = mark;
      var text = t('rmNow').replace('{n}', t(lastRows[i][1]));
      var msg = node('hRemindMsg'); if (msg) msg.textContent = text;
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Satar', { body: text, silent: false }); } catch (e) { /* page-only */ }
      return;
    }
  }

  // Label this widget from the page's own strings. On Islamic editions the
  // page's renderPrayer() relabels #prayerSection from its prayer table, so
  // this runs again after every language change (render() sets <html lang>).
  function labels() {
    var nodes = section.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-t'));
    showFaith();
  }

  // Christian editions: start from the place the phone already has (the same
  // 'satar-loc' the page keeps on this phone). Without one, the inputs stay
  // empty until the user taps for a place.
  function initPlace() {
    if (HAS_PAGE_PRAYER || !node('hLat')) return;
    try {
      var loc = JSON.parse(readStore(window.localStorage, 'satar-loc') || 'null');
      if (loc && loc.src === 'gps') { window.localStorage.removeItem('satar-loc'); return; } // GPS is never kept
      var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
      if (loc && isFinite(loc.lat) && isFinite(loc.lon)) {
        var rLat = (Math.round(loc.lat * 100) / 100 || 0), rLon = (Math.round(loc.lon * 100) / 100 || 0);
        if (rLat !== loc.lat || rLon !== loc.lon) writeStore(window.localStorage, 'satar-loc', JSON.stringify({ lat: rLat, lon: rLon, src: loc.src, tz: loc.tz }));
        if (loc.src === 'manual' && loc.tz === zone) { node('hLat').value = rLat; node('hLon').value = rLon; return; }
      }
    } catch (e) { /* none saved */ }
  }
  // A GPS position is used for this session and never saved (an older saved one is removed).
  var sessionGps = false;
  function savePlace(src) {
    var p = placeInputs();
    var lat = parseFloat(p.lat.value), lon = parseFloat(p.lon.value);
    if (src === 'gps') { sessionGps = true; try { window.localStorage.removeItem('satar-loc'); } catch (e) {} return; }
    sessionGps = false;
    if (!HAS_PAGE_PRAYER && isFinite(lat) && isFinite(lon)) writeStore(window.localStorage, 'satar-loc', JSON.stringify({ lat: (Math.round(lat * 100) / 100 || 0), lon: (Math.round(lon * 100) / 100 || 0), src: src, tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })() }));
  }

  function hook() {
    initPlace();
    if (window.MutationObserver) new MutationObserver(function () { setTimeout(labels, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    if (node('hPickMuslim')) node('hPickMuslim').addEventListener('click', function () { choose('muslim'); });
    if (node('hPickChristian')) node('hPickChristian').addEventListener('click', function () { choose('christian'); });
    if (node('hFixed')) node('hFixed').addEventListener('change', function () { writeStore(window.localStorage, FIXED_KEY, this.checked ? '1' : '0'); showFaith(); });
    if (node('hRemindBtn')) node('hRemindBtn').addEventListener('click', toggleRemind);
    if (node('hCalcBtn')) node('hCalcBtn').addEventListener('click', function () { savePlace('manual'); showFaith(); });
    if (node('hGpsBtn')) node('hGpsBtn').addEventListener('click', function () {
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          node('hLat').value = pos.coords.latitude.toFixed(2);
          node('hLon').value = pos.coords.longitude.toFixed(2);
          savePlace('gps');
          showFaith();
        }, function () {}, { timeout: 10000 });
      } catch (e) { /* no GPS */ }
    });
    if (node('hAreaBtn')) node('hAreaBtn').addEventListener('click', function () {
      var z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
      var P = window.PHONE_TZ_POINT || {};
      var pt = P[z] || (z === 'Africa/Cairo' ? [30.0444, 31.2357] : null);
      if (!pt) {
        // Unknown zone: never fill Cairo silently and never delete a saved
        // manual place. Leave the inputs as they are and ask for a place.
        var place = node('hPlaceText'); if (place) place.textContent = t('hEnterPlace');
        return;
      }
      node('hLat').value = (Math.round(pt[0] * 100) / 100 || 0); node('hLon').value = (Math.round(pt[1] * 100) / 100 || 0);
      try { var savedLoc = JSON.parse(readStore(window.localStorage, 'satar-loc') || 'null'); if (savedLoc && savedLoc.src === 'manual') window.localStorage.removeItem('satar-loc'); } catch (e) {}
      sessionGps = false;
      showFaith();
    });
    // Islamic editions: recompute the Christian table when their place changes.
    ['pCalcBtn', 'pGpsBtn', 'pCairoBtn'].forEach(function (id) { var b = node(id); if (b) b.addEventListener('click', function () { setTimeout(showFaith, 50); }); });
    labels();
    setInterval(function () { if (!HAS_PAGE_PRAYER || faith() === 'christian' || faith() === 'jewish') renderTable(computeNow()); else { var r = computeNow(); lastTimes = r && r.times; lastRows = r && r.rows; } updatePrayerCard(); remindCheck(); }, 30000);
    window.__satarHours = { choose: choose, faith: faith, compute: computeNow, remindCheck: remindCheck, updateCard: updatePrayerCard, api: api };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
