// More in Settings, shared by the 29 editions: no-ads note and phone-wide ad
// blocking steps (P09, P10), security check (P13), what Satar keeps (P43), the
// list of problems (P39) and "delete everything" (P15). It reads this phone's
// storage and builds text with textContent. It opens no connection.
// Strings: English and Arabic here; other languages fall back to English until
// a native speaker writes them.
(function () {
  'use strict';
  var STR = {
    en: {
      noAdsTitle: 'No ads in Satar',
      noAdsText: 'Satar has no ads of its own and no trackers. Its pages load Satar’s own files. A YouTube player loads after you tap it: YouTube can show its own ads there, and it knows you opened it.',
      dnsTitle: 'Block ads on the whole phone',
      dnsAndroid: 'Android: Settings, then Network, then Private DNS. Choose “Private DNS provider hostname” and type the hostname that your ad-blocking DNS service gives you.',
      dnsIos: 'iPhone: install the profile that your ad-blocking DNS service gives you, from Settings, then General, then VPN and Device Management.',
      dnsNote: 'Satar does not pick a service for you and sends nothing to it. The service you choose sees the names of the sites your phone opens.',
      secTitle: 'Security check',
      secLockOn: 'Passcode: set. Your notes, cash and messages are encrypted.',
      secLockShort: 'Passcode: set, but short. Set a new one of 6 to 8 digits in Lock to encrypt your notes, cash and messages.',
      secLockOff: 'Passcode: not set. Set one of 6 to 8 digits in Lock to encrypt your notes, cash and messages.',
      secBackup: 'Last backup: {d}.',
      secBackupNone: 'No backup made on this phone yet.',
      keepTitle: 'What Satar keeps on this phone',
      keepNone: 'Nothing yet.',
      keepEnc: 'encrypted',
      keepNotes: 'Your notes',
      keepCash: 'Your cash notebook',
      keepMsgs: 'Your chats in Messages',
      keepLock: 'The lock: what is needed to check your passcode and open your data',
      keepArchive: 'An older encrypted copy, kept from before the lock was cleared',
      keepLang: 'Your language',
      keepPlace: 'The place you typed for prayer times',
      keepPrayer: 'Your prayer choices and reminders',
      keepLook: 'Your name, look, sound level and Easy mode',
      keepPhone: 'Your country calling code',
      keepBackup: 'The dates of your last backup and its reminder',
      keepErrors: 'The list of problems below',
      keepOther: 'Other Satar settings',
      keepMusic: 'Songs you add in My music are kept on this phone too, and are not counted here.',
      errTitle: 'Problems Satar hit on this phone',
      errNone: 'None so far.',
      errNote: 'This list stays on this phone. Copy it if you want to send it to the Satar team yourself.',
      errCopy: 'Copy the list',
      errCopied: 'Copied.',
      errCopyFail: 'Could not copy. Select the list by hand.',
      wipeBtn: 'Delete everything Satar keeps on this phone',
      wipeQ1: 'Delete your notes, cash notebook, messages, songs, passcode and settings from this phone? A backup file you saved stays where you saved it.',
      wipeQ2: 'This cannot be undone. Delete everything now?',
      wipeFail: 'Some of it could not be deleted. Close Satar everywhere else, then try again.'
    },
    ar: {
      noAdsTitle: 'مفيش إعلانات في ستار',
      noAdsText: 'ستار ما فيهوش إعلانات بتاعته ولا متتبّعات. صفحاته بتفتح ملفات ستار نفسها. مشغّل يوتيوب بيفتح بعد ما تدوس عليه: يوتيوب ممكن يعرض إعلاناته هناك، وبيعرف إنك فتحته.',
      dnsTitle: 'امنع الإعلانات في التليفون كله',
      dnsAndroid: 'أندرويد: الإعدادات، وبعدين الشبكة، وبعدين DNS خاص. اختار «اسم مضيف مزوّد DNS الخاص» واكتب الاسم اللي خدمة منع الإعلانات بتديهولك.',
      dnsIos: 'آيفون: ثبّت البروفايل اللي خدمة منع الإعلانات بتديهولك، من الإعدادات، وبعدين عام، وبعدين VPN وإدارة الجهاز.',
      dnsNote: 'ستار ما بيختارلكش خدمة وما بيبعتلهاش حاجة. الخدمة اللي تختارها بتشوف أسامي المواقع اللي تليفونك بيفتحها.',
      secTitle: 'فحص الأمان',
      secLockOn: 'رمز المرور: متحط. ملاحظاتك وفلوسك ورسايلك مشفّرة.',
      secLockShort: 'رمز المرور: متحط، لكنه قصير. حط رمز جديد من ٦ إلى ٨ أرقام من القفل عشان ملاحظاتك وفلوسك ورسايلك تتشفّر.',
      secLockOff: 'رمز المرور: مش متحط. حط رمز من ٦ إلى ٨ أرقام من القفل عشان ملاحظاتك وفلوسك ورسايلك تتشفّر.',
      secBackup: 'آخر نسخة احتياطية: {d}.',
      secBackupNone: 'لسه ما اتعملتش نسخة احتياطية على التليفون ده.',
      keepTitle: 'ستار شايل إيه على التليفون ده',
      keepNone: 'لسه مفيش حاجة.',
      keepEnc: 'مشفّر',
      keepNotes: 'ملاحظاتك',
      keepCash: 'دفتر الكاش',
      keepMsgs: 'محادثاتك في الرسايل',
      keepLock: 'القفل: اللي محتاجينه عشان نتأكد من رمزك ونفتح بياناتك',
      keepArchive: 'نسخة مشفّرة أقدم، من قبل ما القفل يتمسح',
      keepLang: 'لغتك',
      keepPlace: 'المكان اللي كتبته لمواقيت الصلاة',
      keepPrayer: 'اختيارات الصلاة والتذكير',
      keepLook: 'اسمك والشكل ومستوى الصوت والوضع السهل',
      keepPhone: 'رمز الاتصال لدولتك',
      keepBackup: 'تاريخ آخر نسخة احتياطية وتذكيرها',
      keepErrors: 'قايمة المشاكل اللي تحت',
      keepOther: 'إعدادات ستار تانية',
      keepMusic: 'الأغاني اللي تضيفها في موسيقاي محفوظة على التليفون ده كمان، ومش محسوبة هنا.',
      errTitle: 'مشاكل ستار قابلها على التليفون ده',
      errNone: 'ولا حاجة لحد دلوقتي.',
      errNote: 'القايمة دي بتفضل على التليفون ده. انسخها لو عايز تبعتها لفريق ستار بنفسك.',
      errCopy: 'انسخ القايمة',
      errCopied: 'اتنسخت.',
      errCopyFail: 'ما قدرناش ننسخ. حدّد القايمة بإيدك.',
      wipeBtn: 'امسح كل حاجة ستار شايلها على التليفون ده',
      wipeQ1: 'تمسح ملاحظاتك ودفتر الكاش والرسايل والأغاني ورمز المرور والإعدادات من التليفون ده؟ ملف النسخة الاحتياطية اللي حفظته بيفضل مكانه.',
      wipeQ2: 'ده ما يترجعش. تمسح كل حاجة دلوقتي؟',
      wipeFail: 'فيه حاجات ما اتمسحتش. اقفل ستار من أي مكان تاني، وبعدين جرّب تاني.'
    }
  };
  function t(key, d) {
    var l = String(window.LANG || document.documentElement.getAttribute('lang') || 'en'), s = STR[l] || STR[l.split('-')[0]] || STR.en;
    return (s[key] || STR.en[key] || '').replace('{d}', d || '');
  }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // Which stored key is what. Every key Satar writes has a row here; tests/settings-more.test.mjs checks.
  var KEEPS = [
    [/^(satar-notes(-enc|-ever-created)?|satar-drafts-enc|fc-notes|notesEverCreated)$/, 'keepNotes'],
    [/^satar-cash(-enc)?$/, 'keepCash'],
    [/^satar-msgs(-enc|-penc)?$/, 'keepMsgs'],
    [/^(satar-lock(-next|-backoff)?|satar-autolock|satar-cash-wrapped|satar-enc-(salt|moving)|satar-face)$/, 'keepLock'],
    [/^satar-enc-archive-/, 'keepArchive'],
    [/^satar-lang(:.*)?$/, 'keepLang'],
    [/^satar-loc$/, 'keepPlace'],
    [/^satar-(faith|agpeya-fixed|remind|adhan-voice)$/, 'keepPrayer'],
    [/^satar-(name|theme|vol|easy|onboarded|ui-theme|text-size)$/, 'keepLook'],
    [/^satar-home-cc$/, 'keepPhone'],
    [/^satar-(last-backup|backup-nudge-later)$/, 'keepBackup'],
    [/^satar-errors$/, 'keepErrors']
  ];
  var OURS = /^(satar[-:]|fc-|notesEverCreated$)/;
  function nameOf(key) {
    for (var i = 0; i < KEEPS.length; i++) if (KEEPS[i][0].test(key)) return KEEPS[i][1];
    return 'keepOther';
  }
  function ourKeys() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (OURS.test(k)) out.push(k); } } catch (e) {}
    return out;
  }
  // One row per kind of thing: { name, bytes, enc }. enc is true when every key of that kind is encrypted.
  function keeps() {
    var rows = {}, order = [];
    ourKeys().forEach(function (k) {
      var n = nameOf(k), v = get(k) || '', enc = /-(enc|penc)$/.test(k) || /^satar-enc-archive-/.test(k);
      if (!rows[n]) { rows[n] = { name: n, bytes: 0, enc: true }; order.push(n); }
      rows[n].bytes += (k.length + v.length) * 2;
      if (!enc && !/^(satar-notes-ever-created|notesEverCreated)$/.test(k)) rows[n].enc = false;
    });
    return order.sort().map(function (n) { return rows[n]; });
  }

  function lockLine() {
    if (!get('satar-lock') && !get('satar-lock-next')) return 'secLockOff';
    return get('satar-cash-wrapped') ? 'secLockOn' : 'secLockShort';
  }

  function wipe() {
    if (!window.confirm(t('wipeQ1')) || !window.confirm(t('wipeQ2'))) return Promise.resolve(false);
    // The songs first: if another open Satar holds them, stop before deleting anything else.
    return new Promise(function (done) {
      try { if (window.musDB) { window.musDB.close(); window.musDB = null; } } catch (e) {}
      var r = null;
      try { r = window.indexedDB ? window.indexedDB.deleteDatabase('satar-music') : null; } catch (e) {}
      if (!r) { done(true); return; }
      r.onsuccess = function () { done(true); };
      r.onerror = r.onblocked = function () { done(false); };
    }).then(function (ok) {
      if (ok) {
        ourKeys().forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        try { sessionStorage.removeItem('satar-unlocked'); } catch (e) {}
        ok = !ourKeys().length;
      }
      if (ok) window.location.reload(); else window.alert(t('wipeFail'));
      return ok;
    });
  }

  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function details(id, title, lines) {
    var d = mk('details'); d.id = id;
    d.appendChild(mk('summary', '', title));
    lines.forEach(function (x) { d.appendChild(mk('p', 'note', x)); });
    return d;
  }
  function errorText(list) {
    return list.map(function (e) { return e.time + '  ' + e.file + ':' + e.line + '  ' + e.message; }).join('\n');
  }
  function build() {
    var home = document.getElementById('settingsMore');
    if (!home) return;
    var open = {};
    ['keepsCard', 'errorsCard', 'dnsCard'].forEach(function (id) { var d = document.getElementById(id); open[id] = !!(d && d.open); });
    home.textContent = '';
    home.appendChild(mk('h3', '', t('secTitle')));
    var sec = mk('div'); sec.id = 'secCard';
    sec.appendChild(mk('p', 'note', t(lockLine())));
    var last = get('satar-last-backup');
    sec.appendChild(mk('p', 'note', /^\d{4}-\d\d-\d\d$/.test(last || '') ? t('secBackup', '\u2068' + last + '\u2069') : t('secBackupNone')));
    home.appendChild(sec);

    home.appendChild(mk('h3', '', t('noAdsTitle')));
    home.appendChild(mk('p', 'note', t('noAdsText')));
    home.appendChild(details('dnsCard', t('dnsTitle'), [t('dnsAndroid'), t('dnsIos'), t('dnsNote')]));

    var rows = keeps().map(function (r) {
      return t(r.name) + ': \u2068' + Math.max(0.1, r.bytes / 1024).toFixed(1) + ' KB\u2069' + (r.enc ? ' (' + t('keepEnc') + ')' : '');
    });
    home.appendChild(details('keepsCard', t('keepTitle'), (rows.length ? rows : [t('keepNone')]).concat(t('keepMusic'))));

    var errs = window.SatarErrors ? window.SatarErrors.list() : [];
    var e = details('errorsCard', t('errTitle') + ' (' + errs.length + ')', [errs.length ? t('errNote') : t('errNone')]);
    if (errs.length) {
      var pre = mk('pre', '', errorText(errs)); pre.dir = 'ltr'; pre.id = 'errorsText';
      pre.style.cssText = 'white-space:pre-wrap;word-break:break-word;font-size:0.85rem';
      var b = mk('button', 'small', t('errCopy')); b.type = 'button'; b.id = 'errorsCopyBtn';
      b.addEventListener('click', function () {
        var fail = function () { b.textContent = t('errCopyFail'); };
        try { navigator.clipboard.writeText(pre.textContent).then(function () { b.textContent = t('errCopied'); }, fail); } catch (x) { fail(); }
      });
      e.appendChild(pre); e.appendChild(b);
    }
    home.appendChild(e);

    var w = mk('button', '', t('wipeBtn')); w.type = 'button'; w.id = 'wipeBtn';
    w.addEventListener('click', wipe);
    home.appendChild(w);
    Object.keys(open).forEach(function (id) { if (open[id]) document.getElementById(id).open = true; });
  }

  window.SatarSettings = { build: build, keeps: keeps, nameOf: nameOf, wipe: wipe, lockLine: lockLine, strings: STR };
  function start() {
    build();
    var more = document.getElementById('moreBtn');
    if (more) more.addEventListener('click', build);
    try { new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
