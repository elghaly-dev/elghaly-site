/* Satar plus: shared features for every edition. One file, loaded by all 29
   editions after their own scripts. Nothing in this file sends anything
   anywhere: it never calls fetch, XMLHttpRequest, sendBeacon, WebSocket or
   EventSource, and it builds every element with textContent (no innerHTML).
   tests/satar-plus.test.mjs checks those rules on every push.

   Sections:
     PLUS-CORE    strings and helpers
     PLUS-NETLOG  "What Satar sent": every connection this page made
     PLUS-AFTERCHECK  the one hook each edition's checkForward() calls
     PLUS-CLICKED "Already tapped it?" steps under a Dangerous verdict
     PLUS-PHONE   phone-number check inside messages (SatarPlus.review)
     PLUS-REPORT  the report draft, one tap to a verified official body
     PLUS-ASK     ask someone you trust, through the phone's share sheet
     PLUS-EASY    easy mode: large text, fewer buttons, verdict read aloud
     PLUS-PASTE   one-tap Paste next to the message box (on click) */
(function () {
  'use strict';
  if (window.SatarPlus) return;

  /* PLUS-CORE-START */
  // Strings: English and Arabic here; other languages fall back to English
  // until a native speaker writes and checks them.
  var STR = {
    en: {
      netLink: 'What Satar sent',
      netTitle: 'What Satar sent',
      netIntro: 'Every file and page this screen could see being loaded since you opened it. It cannot see the browser\'s own services, such as a reading voice. Your messages, notes and cash notebook are not sent anywhere, so they never appear in this list.',
      netOther: 'Other places',
      netOtherNone: 'None. Nothing has gone to any other place.',
      netBlocked: 'Stopped by Satar’s rules',
      netBlockedNone: 'Nothing was stopped.',
      netOwn: 'Satar’s own files, loaded from this site ({n})',
      netVideo: 'Video player, opened when you tapped a channel',
      netFrame: 'Embedded page',
      netMedia: 'Sound or video',
      netNote: 'Once a video player is open, it talks to its own provider. Satar cannot see inside it, and closing the channel closes it.',
      netDropped: '{n} more entries were not kept, to keep this list short.',
      netRefresh: 'Refresh',
      netCopy: 'Copy the list',
      netCopied: 'Copied to the clipboard. Other apps on this phone can read the clipboard.',
      netClose: 'Close',
      netAt: 'at',
      clkTitle: 'Already tapped it, replied, or paid? Do this now',
      clkLinkH: 'I opened the link',
      clkLinkB: 'Close the page and do not type anything into it. If you typed a password there, change it now from the real app or website, and turn on two-step sign-in.',
      clkCodeH: 'I shared a code or a password',
      clkCodeB: 'Contact the service the code belongs to right away, through its official app or the number printed on your card, and tell them what happened. Change that password.',
      clkMoneyH: 'I sent money or card details',
      clkMoneyB: 'Call your bank now on the number printed on your card or shown in its official app, and ask it to stop the card and the transfer.',
      clkAppH: 'I installed something it sent',
      clkAppB: 'Delete the app you installed. If the phone then behaves strangely, ask your phone maker’s official support.',
      clkKeep: 'Keep the message: it helps if you report it. Do not reply to the sender, and do not call numbers written in it.',
      clkReport: 'Draft a report',
      askBtn: 'Ask someone you trust',
      askText: 'I got this message. Satar says it may be a scam. Is it real? Please call me before I answer it.',
      askNote: 'You pick who gets it. Links in the message are changed so they cannot be tapped.',
      askCopied: 'Copied. Paste it to someone you trust.',
      askFail: 'Could not share it. Show them this screen.',
      phRsnOfficial: 'It says it comes from a bank, an official body or a delivery company, but asks you to contact a number from another country: {num}.',
      phRsnForeign: 'It asks you to contact a number from another country: {num}.',
      phRsnPremium: 'It asks you to contact a number that can cost extra per minute: {num}.',
      phAlsoPremium: 'Also: it gives a number that can cost extra per minute: {num}.',
      phAct: 'Do not call or message that number. Reach the organisation through its official app or the number printed on your card.',
      phAlso: 'Also: it gives a number from another country: {num}.',
      phSetTitle: 'Phone-number check',
      phSetLabel: 'Your country calling code:',
      phSetNote: 'Used on this phone to spot numbers from other countries. Leave it empty to turn the check off.',
      phSetNoteOff: 'No country code is set on this phone, so this check is off. Type yours to turn it on.',
      repSendTitle: 'Send it to an official body',
      repSendNote: 'Satar sends nothing. The button copies the draft and opens the official page; you decide what to send there.',
      repSendNone: 'No official reporting channel is set up in Satar for your country yet. Keep the draft, and contact your bank or the police directly.',
      repSendWeb: 'Copy the draft and open: {name}',
      repSendApp: 'Report it in the {name} app.',
      repSendCopied: 'The draft is copied. Paste it on the page that opened.',
      easyOff: 'Easy mode',
      easyOn: 'Easy mode is on. Tap to turn it off.',
      easyHint: 'Large text, fewer buttons, and the verdict is read aloud.',
      easyNoVoice: 'This phone has no voice on the device for this language, so the verdict is shown in large text.',
      pasteBtn: 'Paste',
      pasteFallback: 'Paste did not work here. Press and hold the message box, then choose Paste.',
      pasteEmpty: 'Nothing to paste. Copy the message first, then tap Paste.',
      pasteTruncated: 'The first 10,000 characters were pasted; the rest was left out.'
    },
    ar: {
      netLink: 'ما أرسله ستار',
      netTitle: 'ما أرسله ستار',
      netIntro: 'كل ملف وصفحة استطاعت هذه الشاشة رؤية تحميلها منذ فتحتها. لا ترى خدمات المتصفح نفسه، مثل صوت القراءة. رسائلك وملاحظاتك ودفتر الكاش لا تُرسل إلى أي مكان، لذلك لا تظهر في هذه القائمة أبدًا.',
      netOther: 'أماكن أخرى',
      netOtherNone: 'لا شيء. لم يذهب أي شيء إلى مكان آخر.',
      netBlocked: 'ما أوقفته قواعد ستار',
      netBlockedNone: 'لم يتوقف أي شيء.',
      netOwn: 'ملفات ستار نفسها، من هذا الموقع ({n})',
      netVideo: 'مشغّل فيديو، فُتح عندما ضغطت على قناة',
      netFrame: 'صفحة مدمجة',
      netMedia: 'صوت أو فيديو',
      netNote: 'بعد فتح مشغّل الفيديو يتصل بمزوّده مباشرة. لا يرى ستار ما بداخله، وإغلاق القناة يغلقه.',
      netDropped: 'لم تُحفظ {n} عناصر أخرى، حتى تبقى القائمة قصيرة.',
      netRefresh: 'تحديث',
      netCopy: 'انسخ القائمة',
      netCopied: 'تم النسخ إلى الحافظة. التطبيقات الأخرى على هذا الهاتف تستطيع قراءة الحافظة.',
      netClose: 'إغلاق',
      netAt: 'الساعة',
      clkTitle: 'ضغطت على الرابط، أو رددت، أو دفعت؟ افعل هذا الآن',
      clkLinkH: 'فتحت الرابط',
      clkLinkB: 'أغلق الصفحة ولا تكتب فيها شيئًا. إذا كتبت فيها كلمة مرور، غيّرها الآن من التطبيق أو الموقع الرسمي، وفعّل التحقق بخطوتين.',
      clkCodeH: 'شاركت رمزًا أو كلمة مرور',
      clkCodeB: 'تواصل فورًا مع الجهة صاحبة الرمز من تطبيقها الرسمي أو من الرقم المطبوع على بطاقتك، وأخبرها بما حدث. وغيّر كلمة المرور.',
      clkMoneyH: 'أرسلت مالًا أو بيانات بطاقة',
      clkMoneyB: 'اتصل ببنكك الآن على الرقم المطبوع على بطاقتك أو الظاهر في تطبيقه الرسمي، واطلب إيقاف البطاقة والتحويل.',
      clkAppH: 'ثبّتُّ تطبيقًا أرسله',
      clkAppB: 'احذف التطبيق الذي ثبّته. إذا تصرّف الهاتف بعدها بشكل غريب، اطلب المساعدة من الدعم الرسمي للشركة المصنّعة لهاتفك.',
      clkKeep: 'احتفظ بالرسالة، فهي تفيد إذا أبلغت عنها. لا ترد على المرسل، ولا تتصل بأرقام مكتوبة فيها.',
      clkReport: 'اكتب بلاغًا',
      askBtn: 'اسأل حد بتثق فيه',
      askText: 'جالي المسج ده. ستار بيقول ممكن يكون نصب. ده حقيقي؟ كلّمني قبل ما أرد عليه.',
      askNote: 'إنت اللي بتختار هيروح لمين. الروابط اللي في المسج بتتغيّر عشان ما حدش يدوس عليها.',
      askCopied: 'اتنسخ. الصقه لحد بتثق فيه.',
      askFail: 'ما قدرناش نشاركه. ورّيهم الشاشة دي.',
      phRsnOfficial: 'تقول إنها من بنك أو جهة رسمية أو شركة توصيل، لكنها تطلب منك التواصل مع رقم من دولة أخرى: {num}.',
      phRsnForeign: 'تطلب منك التواصل مع رقم من دولة أخرى: {num}.',
      phRsnPremium: 'تطلب منك التواصل مع رقم ممكن يكلّفك زيادة في الدقيقة: {num}.',
      phAlsoPremium: 'وأيضًا: فيها رقم ممكن يكلّفك زيادة في الدقيقة: {num}.',
      phAct: 'لا تتصل بهذا الرقم ولا تراسله. تواصل مع الجهة من تطبيقها الرسمي أو من الرقم المطبوع على بطاقتك.',
      phAlso: 'وأيضًا: فيها رقم من دولة أخرى: {num}.',
      phSetTitle: 'فحص أرقام الهاتف',
      phSetLabel: 'رمز الاتصال لدولتك:',
      phSetNote: 'يُستخدم على هذا الهاتف لكشف الأرقام من دول أخرى. اتركه فارغًا لإيقاف الفحص.',
      phSetNoteOff: 'لا يوجد رمز دولة على هذا الهاتف، لذلك هذا الفحص متوقف. اكتب رمزك لتشغيله.',
      repSendTitle: 'أرسله إلى جهة رسمية',
      repSendNote: 'ستار لا يرسل شيئًا. الزر ينسخ المسودة ويفتح الصفحة الرسمية، وأنت تقرر ما ترسله هناك.',
      repSendNone: 'لم تُضبط في ستار بعد قناة رسمية للإبلاغ في دولتك. احتفظ بالمسودة، وتواصل مع بنكك أو الشرطة مباشرة.',
      repSendWeb: 'انسخ المسودة وافتح: {name}',
      repSendApp: 'أبلغ عنها في تطبيق {name}.',
      repSendCopied: 'تم نسخ المسودة. الصقها في الصفحة التي فُتحت.',
      easyOff: 'الوضع السهل',
      easyOn: 'الوضع السهل مفعّل. اضغط لإيقافه.',
      easyHint: 'خط كبير، وأزرار أقل، ويُقرأ الحكم بصوت عالٍ.',
      easyNoVoice: 'لا يوجد على هذا الهاتف صوت داخلي لهذه اللغة، لذلك يظهر الحكم بخط كبير.',
      pasteBtn: 'الصق',
      pasteFallback: 'لم يعمل اللصق هنا. اضغط مطولًا على مربع الرسالة، ثم اختر لصق.',
      pasteEmpty: 'لا شيء للصقه. انسخ الرسالة أولًا، ثم اضغط الصق.',
      pasteTruncated: 'تم لصق أول 10,000 حرف، وتُرك الباقي.'
    }
  };

  function lang() {
    var l = (typeof window.LANG === 'string' && window.LANG) || document.documentElement.getAttribute('lang') || 'en';
    return String(l);
  }
  function t(key, vars) {
    var l = lang(), d = STR[l] || STR[l.split('-')[0]] || STR.en;
    var s = d[key] !== undefined ? d[key] : (STR.en[key] !== undefined ? STR.en[key] : '');
    if (vars) for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  function mk(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function onLangChange(fn) {
    // The editions set <html lang> in render(); follow that instead of wrapping setLang.
    try {
      new MutationObserver(function () { fn(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (e) {}
  }
  function beforeFooter(node) {
    var f = document.querySelector('footer');
    if (f && f.parentNode) f.parentNode.insertBefore(node, f); else document.body.appendChild(node);
  }
  /* PLUS-CORE-END */

  /* PLUS-NETLOG-START: "What Satar sent". Collects, in this page's memory and
     nowhere else, every connection the page makes: the browser's resource
     timing list, elements that load from a URL (iframe, audio, video, img,
     script, link), and anything the page's CSP stopped. Query strings are cut
     off before display. Nothing is stored on the phone or sent. */
  var NET_MAX = 500;
  var net = { own: [], other: [], blocked: [], dropped: 0, seen: {} };
  var netUi = null;

  function urlParts(u) {
    try { var x = new URL(u, location.href); return { origin: x.origin, host: x.host, path: x.pathname, scheme: x.protocol }; } catch (e) { return null; }
  }
  function netAdd(list, item) {
    var key = list === net.blocked ? 'b|' + item.url : item.url;
    if (net.seen[key]) { net.seen[key].n++; return; }
    if (net.own.length + net.other.length + net.blocked.length >= NET_MAX) { net.dropped++; return; }
    item.n = 1;
    net.seen[key] = item;
    list.push(item);
    netRender();
  }
  function netRecord(u, type) {
    if (!u || typeof u !== 'string') return;
    if (/^(data|blob|about|javascript):/i.test(u)) return; // stays inside the page
    var p = urlParts(u);
    if (!p || (p.scheme !== 'http:' && p.scheme !== 'https:')) return;
    var item = { url: p.origin + p.path, host: p.host, type: String(type || ''), at: new Date() };
    netAdd(p.origin === location.origin ? net.own : net.other, item);
  }
  var TAG_TYPE = { IFRAME: 'iframe', AUDIO: 'audio', VIDEO: 'video', SOURCE: 'media', IMG: 'img', SCRIPT: 'script' };
  function netScan(n) {
    if (!n || n.nodeType !== 1) return;
    var ty = TAG_TYPE[n.tagName];
    if (ty) netRecord(n.getAttribute('src'), ty);
    else if (n.tagName === 'LINK' && /(^|\s)(stylesheet|preload|icon|manifest|prefetch)(\s|$)/i.test(n.getAttribute('rel') || '')) netRecord(n.getAttribute('href'), 'link');
    if (n.querySelectorAll) {
      var kids = n.querySelectorAll('iframe[src],audio[src],video[src],source[src],img[src],script[src]');
      for (var i = 0; i < kids.length; i++) netRecord(kids[i].getAttribute('src'), TAG_TYPE[kids[i].tagName]);
    }
  }
  function netStart() {
    netRecord(location.href, 'page');
    try {
      if (performance.setResourceTimingBufferSize) performance.setResourceTimingBufferSize(NET_MAX);
      var po = new PerformanceObserver(function (list) {
        var es = list.getEntries();
        for (var i = 0; i < es.length; i++) netRecord(es[i].name, es[i].initiatorType);
      });
      po.observe({ type: 'resource', buffered: true });
    } catch (e) {
      try { var es2 = performance.getEntriesByType('resource'); for (var j = 0; j < es2.length; j++) netRecord(es2[j].name, es2[j].initiatorType); } catch (e2) {}
    }
    try {
      netScan(document.documentElement);
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          if (ms[i].type === 'attributes') netScan(ms[i].target);
          else for (var k = 0; k < ms[i].addedNodes.length; k++) netScan(ms[i].addedNodes[k]);
        }
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href'] });
    } catch (e) {}
    document.addEventListener('securitypolicyviolation', function (e) {
      var raw = String(e.blockedURI || '');
      var p = urlParts(raw);
      netAdd(net.blocked, {
        url: p && /^https?:$/.test(p.scheme) ? p.origin + p.path : raw.slice(0, 80),
        host: p ? p.host : raw.slice(0, 80),
        type: String(e.effectiveDirective || e.violatedDirective || ''),
        at: new Date()
      });
    });
  }
  function netLabel(item) {
    if (item.type === 'iframe' && /(^|\.)youtube-nocookie\.com$/.test(item.host)) return t('netVideo');
    if (item.type === 'iframe') return t('netFrame');
    if (item.type === 'audio' || item.type === 'video' || item.type === 'media') return t('netMedia');
    return '';
  }
  function netTime(d) {
    try { return d.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch (e) { return d.toISOString().slice(11, 19); }
  }
  function netLine(item, showHost) {
    var li = mk('li');
    var main = mk('span', { dir: 'ltr' }, showHost ? item.host : item.url.replace(location.origin, ''));
    li.appendChild(main);
    var label = netLabel(item);
    var extra = (label ? ' · ' + label : '') + ' · ' + t('netAt') + ' ' + netTime(item.at) + (item.n > 1 ? ' · ×' + item.n : '');
    li.appendChild(mk('span', { 'class': 'note' }, extra));
    return li;
  }
  function netList(items, emptyKey, showHost) {
    var ul = mk('ul');
    if (!items.length) { ul.appendChild(mk('li', null, t(emptyKey))); return ul; }
    for (var i = 0; i < items.length; i++) ul.appendChild(netLine(items[i], showHost));
    return ul;
  }
  function netText() {
    var lines = [t('netTitle'), ''];
    lines.push(t('netOther') + ':');
    if (!net.other.length) lines.push('  ' + t('netOtherNone'));
    net.other.forEach(function (x) { lines.push('  ' + x.url + ' (' + (netLabel(x) || x.type) + ', ' + netTime(x.at) + ')'); });
    lines.push(t('netBlocked') + ':');
    if (!net.blocked.length) lines.push('  ' + t('netBlockedNone'));
    net.blocked.forEach(function (x) { lines.push('  ' + x.url + ' (' + x.type + ', ' + netTime(x.at) + ')'); });
    lines.push(t('netOwn', { n: net.own.length }) + ':');
    net.own.forEach(function (x) { lines.push('  ' + x.url.replace(location.origin, '')); });
    if (net.dropped) lines.push(t('netDropped', { n: net.dropped }));
    return lines.join('\n');
  }
  function netRender() {
    if (!netUi || netUi.sec.hidden) return;
    var b = netUi.body;
    while (b.firstChild) b.removeChild(b.firstChild);
    b.appendChild(mk('p', null, t('netIntro')));
    b.appendChild(mk('h3', null, t('netOther')));
    b.appendChild(netList(net.other, 'netOtherNone', false));
    b.appendChild(mk('h3', null, t('netBlocked')));
    b.appendChild(netList(net.blocked, 'netBlockedNone', false));
    var det = mk('details');
    det.appendChild(mk('summary', null, t('netOwn', { n: net.own.length })));
    det.appendChild(netList(net.own, 'netOtherNone', false));
    b.appendChild(det);
    if (net.dropped) b.appendChild(mk('p', { 'class': 'note' }, t('netDropped', { n: net.dropped })));
    b.appendChild(mk('p', { 'class': 'note' }, t('netNote')));
  }
  function netLabels() {
    if (!netUi) return;
    netUi.h2.textContent = t('netTitle');
    netUi.link.textContent = t('netLink');
    netUi.refresh.textContent = t('netRefresh');
    netUi.copy.textContent = t('netCopy');
    netUi.close.textContent = t('netClose');
    netRender();
  }
  function netOpen() {
    netUi.sec.hidden = false;
    netRender();
    try { netUi.sec.scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function netBuild() {
    var sec = mk('section', { id: 'satarNetSection' });
    sec.hidden = true;
    var h2 = mk('h2');
    var body = mk('div', { id: 'satarNetBody' });
    var row = mk('div', { 'class': 'row' });
    var refresh = mk('button', { type: 'button', id: 'satarNetRefresh' });
    var copy = mk('button', { type: 'button', id: 'satarNetCopy' });
    var close = mk('button', { type: 'button', id: 'satarNetClose' });
    var msg = mk('div', { 'class': 'row', id: 'satarNetMsg', 'aria-live': 'polite' });
    row.appendChild(refresh); row.appendChild(copy); row.appendChild(close);
    sec.appendChild(h2); sec.appendChild(body); sec.appendChild(row); sec.appendChild(msg);
    beforeFooter(sec);
    var link = mk('a', { href: '#satarNetSection', id: 'satarNetLink', style: 'color:inherit' });
    var holder = mk('div');
    holder.appendChild(link);
    var foot = document.querySelector('footer');
    if (foot) foot.appendChild(holder); else sec.parentNode.insertBefore(holder, sec);
    netUi = { sec: sec, h2: h2, body: body, link: link, refresh: refresh, copy: copy, close: close, msg: msg };
    link.addEventListener('click', function (e) { e.preventDefault(); netOpen(); });
    refresh.addEventListener('click', function () { netRender(); msg.textContent = ''; });
    close.addEventListener('click', function () { sec.hidden = true; });
    copy.addEventListener('click', function () {
      var text = netText();
      try {
        navigator.clipboard.writeText(text).then(function () { msg.textContent = t('netCopied'); }, function () { msg.textContent = ''; });
      } catch (e) { msg.textContent = ''; }
    });
    netLabels();
    onLangChange(netLabels);
  }
  /* PLUS-NETLOG-END */

  /* PLUS-AFTERCHECK-START: every edition's checkForward() ends with one call,
     SatarPlus.afterCheck(box, kind, text). kind is 'danger', 'unknown',
     'clear', or 'empty' when nothing was pasted. Handlers add to the result
     area; nothing leaves the phone. */
  var afterHandlers = [];
  function afterCheck(box, kind, text) {
    for (var i = 0; i < afterHandlers.length; i++) {
      try { afterHandlers[i](box, String(kind || ''), String(text || '')); } catch (e) {}
    }
  }
  function afterBox(box, id) {
    // A container right after the verdict box, reused on every check.
    // Containers keep their creation order right after the verdict box.
    var c = document.getElementById(id);
    if (!c) {
      c = mk('div', { id: id, 'data-plus': '1' });
      var at = box;
      while (at && at.nextElementSibling && at.nextElementSibling.getAttribute('data-plus') === '1') at = at.nextElementSibling;
      if (at && at.parentNode) at.parentNode.insertBefore(c, at.nextSibling);
    }
    while (c.firstChild) c.removeChild(c.firstChild);
    return c;
  }
  /* PLUS-AFTERCHECK-END */

  /* PLUS-CLICKED-START: "Already tapped it?" steps under a Dangerous verdict.
     General steps only: no phone numbers or addresses are written here; the
     user calls the number on their own card or uses the official app. */
  var CLK_STEPS = [['clkLinkH', 'clkLinkB'], ['clkCodeH', 'clkCodeB'], ['clkMoneyH', 'clkMoneyB'], ['clkAppH', 'clkAppB']];
  function clickedPanel(box, kind) {
    var c = afterBox(box, 'satarClicked');
    if (kind !== 'danger') { c.hidden = true; return; }
    c.hidden = false;
    var det = mk('details', { id: 'satarClickedPanel', 'class': 'note' });
    det.appendChild(mk('summary', null, t('clkTitle')));
    for (var i = 0; i < CLK_STEPS.length; i++) {
      var p = mk('p');
      p.appendChild(mk('b', null, t(CLK_STEPS[i][0]) + ': '));
      p.appendChild(document.createTextNode(t(CLK_STEPS[i][1])));
      det.appendChild(p);
    }
    det.appendChild(mk('p', null, t('clkKeep')));
    var rep = mk('button', { type: 'button', id: 'satarClickedReport' }, t('clkReport'));
    rep.addEventListener('click', function () { var b = document.getElementById('servantReportBtn'); if (b) b.click(); });
    det.appendChild(rep);
    c.appendChild(det);
  }
  afterHandlers.push(clickedPanel);
  /* PLUS-CLICKED-END */

  /* PLUS-PHONE-START: phone-number check inside messages.
     A message that asks you to call, message or WhatsApp a number written in
     international form (+CC… or 00CC…, or a wa.me link) whose country code is
     not your own:
       - claims to be a bank, an official body or a delivery company -> Dangerous
       - otherwise                                                    -> at least Unknown
     It only ever raises a verdict, never lowers it; when the verdict is
     already at that level it adds an "Also:" line. Numbers written in local
     form are left alone (their country cannot be told from the digits).
     Your own code: what you set (localStorage 'satar-home-cc', 'off' = check
     off), else a guess from the phone's time zone. Runs on the phone. */
  // [VERIFY] Country calling codes below against the ITU-T E.164 list before release.
  var CC_BY_TZ = {
    'Asia/Dubai': '971', 'Africa/Cairo': '20', 'Asia/Riyadh': '966', 'Asia/Qatar': '974',
    'Asia/Kuwait': '965', 'Asia/Bahrain': '973', 'Asia/Muscat': '968', 'Asia/Amman': '962',
    'Asia/Beirut': '961', 'Asia/Kolkata': '91', 'Asia/Calcutta': '91', 'Asia/Karachi': '92',
    'Asia/Manila': '63', 'Asia/Dhaka': '880', 'Asia/Kathmandu': '977', 'Asia/Colombo': '94',
    'Europe/London': '44'
  };
  var HOME_KEY = 'satar-home-cc';
  // ITU-T E.164: a full international number has at most 15 digits.
  var E164_MAX = 15, NUM_MIN = 7;
  var OFFICIAL_RE = /\b(bank|police|ministry|customs|court|government|tax office|post office|courier|delivery company|parcel|shipment)\b|بنك|مصرف|شرطة|وزارة|جمارك|محكمة|حكومة|ضرائب|بريد|شحنة|طرد|توصيل|مخالفة|غرامة/i;
  var CONTACT_RE = /\b(call|whatsapp|whats app|reply|text|message|contact|dial|ring)\b|اتصل|كلم|كلّم|واتساب|واتس|رد علي|ردّ|راسل|تواصل/i;
  var phoneLast = null;
  // An amount right after a currency code or sign ("AED +1000000") is not a phone number.
  var CURRENCY_BEFORE = /(aed|usd|eur|gbp|sar|egp|qar|kwd|bhd|omr|inr|pkr|php|bdt|dhs?|\$|€|£|درهم|ريال|جنيه|دولار|دينار)\s*$/i;
  var NOT_PHONE_BEFORE = /((order|ref|reference|invoice|tracking|awb|account|acc|iban)(\s*(no\.?|number|#))?|#|رقم الطلب|رقم الشحنة|رقم الفاتورة|مرجع|حساب)\s*[:#.]?\s*$/i;

  function westernDigits(s) {
    return String(s || '')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function homeCC() {
    try {
      var s = localStorage.getItem(HOME_KEY);
      if (s === 'off') return '';
      if (s && /^\d{1,3}$/.test(s)) return s;
    } catch (e) {}
    try { var tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (CC_BY_TZ[tz]) return CC_BY_TZ[tz]; } catch (e) {}
    return '';
  }
  function findIntl(text) {
    var s = westernDigits(text), out = [], m;
    var wa = /wa\.me\/\+?(\d{7,15})/gi;
    while ((m = wa.exec(s))) out.push({ raw: '+' + m[1], digits: m[1] });
    var re = /(?:\+|(?:^|[^\d])00)\s?\d[\d\s().-]{4,20}\d/g;
    while ((m = re.exec(s))) {
      var raw = m[0].replace(/^[^\d+]+/, '').trim();
      // An order, invoice or tracking number that starts with 00 is not a phone number.
      var before = s.slice(Math.max(0, m.index - 20), m.index + (m[0].length - m[0].replace(/^[^\d+]+/, '').length));
      if (raw.charAt(0) !== '+' && NOT_PHONE_BEFORE.test(before)) continue;
      if (CURRENCY_BEFORE.test(s.slice(Math.max(0, m.index - 12), m.index + (m[0].length - m[0].replace(/^[^\d+]+/, '').length)))) continue;
      var d = raw.replace(/\D/g, '');
      if (raw.charAt(0) !== '+') d = d.replace(/^00/, '');
      if (d.length >= NUM_MIN && d.length <= E164_MAX && !out.some(function (x) { return x.digits === d; })) out.push({ raw: raw, digits: d });
    }
    return out;
  }
  function sentences(text) {
    return String(text).split(/[.!?؟\n]+(?:\s|$)|[!?؟\n]+/).filter(function (s) { return s.trim(); });
  }
  // Extra-cost numbers (P37): +1 900 anywhere, and a local 0900 number, except where
  // 0900 starts an ordinary mobile number (Vietnam, Japan). [VERIFY] per country.
  function premiumNumber(text, cc) {
    var s = westernDigits(text);
    var m = /(?:^|[^\d])((?:\+|00)1[\s().-]{0,2}900[\s().-]{0,2}\d{3}[\s.-]?\d{4})(?!\d)/.exec(s);
    if (!m && cc !== '84' && cc !== '81') m = /(?:^|[^\d+])(0900[\s-]?\d[\d\s-]{2,8}\d)(?!\d)/.exec(s);
    if (!m || NOT_PHONE_BEFORE.test(s.slice(Math.max(0, m.index - 20), m.index + 1))) return '';
    return m[1].trim();
  }
  function phoneFacts(text) {
    var off = false; try { off = localStorage.getItem(HOME_KEY) === 'off'; } catch (e) {}
    if (off) return null;
    var cc = homeCC(), f = cc ? foreignFacts(text, cc) : null, p = premiumNumber(text, cc);
    if ((f && f.level === 'danger') || !p || !isContact(String(text))) return f;
    return { num: '\u2066' + p + '\u2069', official: false, premium: true, level: 'unknown' };
  }
  function isContact(s) {
    var mA = typeof window.matchAny === 'function' ? window.matchAny : null;
    return CONTACT_RE.test(s) || !!(mA && mA('call', s, s.toLowerCase())) || /wa\.me\//i.test(s);
  }
  function foreignFacts(text, cc) {
    var foreign = findIntl(text).filter(function (n) { return n.digits.indexOf(cc) !== 0; });
    if (!foreign.length) return null;
    var mA = typeof window.matchAny === 'function' ? window.matchAny : null;
    var isOfficial = function (s) { return OFFICIAL_RE.test(s) || !!(mA && mA('bank', s, s.toLowerCase())); };
    if (!isContact(String(text))) return null;
    // Dangerous needs the official word and the contact verb in the same sentence, so a
    // family message ("the parcel from home came. Call me on +20 ...") stays Unknown.
    var official = sentences(String(text)).some(function (s) { return isOfficial(s) && isContact(s); });
    return { num: '⁦' + foreign[0].raw + '⁩', official: official, level: official ? 'danger' : 'unknown' };
  }
  var LEVEL = { clear: 0, unknown: 1, danger: 2 };
  function review(text, kind) {
    phoneLast = null;
    var f = phoneFacts(text);
    if (!f) return null;
    phoneLast = { facts: f, raised: false };
    if (LEVEL[f.level] <= (LEVEL[kind] || 0)) return null;
    phoneLast.raised = true;
    return { kind: f.level, reason: t(f.official ? 'phRsnOfficial' : f.premium ? 'phRsnPremium' : 'phRsnForeign', { num: f.num }), action: t('phAct') };
  }
  function phoneAlso(box, kind) {
    var c = afterBox(box, 'satarPhone');
    c.hidden = true;
    if (kind === 'empty' || !phoneLast || phoneLast.raised) return;
    c.hidden = false;
    c.appendChild(mk('p', { 'class': 'note' }, t(phoneLast.facts.premium ? 'phAlsoPremium' : 'phAlso', { num: phoneLast.facts.num })));
  }
  afterHandlers.unshift(phoneAlso); // the "Also:" line sits right under the verdict
  function phoneSettings() {
    var sec = document.getElementById('checkSection');
    if (!sec || document.getElementById('satarPhoneSet')) return;
    var det = mk('details', { id: 'satarPhoneSet', 'class': 'note' });
    var sum = mk('summary');
    var lab = mk('label', { 'for': 'satarHomeCC' });
    var inp = mk('input', { id: 'satarHomeCC', type: 'text', inputmode: 'numeric', maxlength: '3', size: '4', dir: 'ltr', autocomplete: 'off' });
    var note = mk('p');
    var fill = function () {
      sum.textContent = t('phSetTitle');
      lab.textContent = t('phSetLabel') + ' +';
      note.textContent = homeCC() ? t('phSetNote') : t('phSetNoteOff');
    };
    inp.value = homeCC();
    inp.addEventListener('change', function () {
      var v = westernDigits(inp.value).replace(/\D/g, '').slice(0, 3);
      inp.value = v;
      try { localStorage.setItem(HOME_KEY, v ? v : 'off'); } catch (e) {}
    });
    det.appendChild(sum); det.appendChild(lab); det.appendChild(inp); det.appendChild(note);
    var res = document.getElementById('result');
    var after = res && res.parentNode === sec ? res.nextSibling : null;
    sec.insertBefore(det, after);
    fill();
    onLangChange(fill);
  }
  /* PLUS-PHONE-END */

  /* PLUS-REPORT-START: one tap from the report draft to an official body.
     The user decides: the button copies the draft to the clipboard and opens
     the official page in a new tab; Satar itself sends nothing. Channels are
     matched to the user's country calling code (the phone-number check
     setting). An entry is shown to users only when verified is true. */
  // [VERIFY] Every entry: the owner opens the source page, confirms the URL and
  // the names, then sets verified: true and fills checked with that date.
  // Found on official pages on 2026-11-24, not yet confirmed by the owner.
  var REPORT_CHANNELS = [
    { id: 'ae-tdra-sms-spam', cc: '971', kind: 'web', verified: false, checked: '',
      name: { en: 'TDRA SMS Spam service', ar: 'خدمة الرسائل النصية المزعجة، هيئة تنظيم الاتصالات والحكومة الرقمية' },
      url: 'https://tdra.gov.ae/en/Services/sms-spam',
      source: 'https://tdra.gov.ae/en/Services/sms-spam' },
    { id: 'ae-dubai-police-ecrime', cc: '971', kind: 'web', verified: false, checked: '',
      name: { en: 'Dubai Police eCrime', ar: 'الإبلاغ عن الجرائم الإلكترونية، شرطة دبي' },
      url: 'https://www.dubaipolice.gov.ae/app/services/ecrime',
      source: 'https://csc.gov.ae/en/report-an-incident' },
    { id: 'ae-csc-incident', cc: '971', kind: 'web', verified: false, checked: '',
      name: { en: 'UAE Cybersecurity Council: report an incident', ar: 'مجلس الأمن السيبراني: الإبلاغ عن حادثة' },
      url: 'https://csc.gov.ae/en/report-an-incident',
      source: 'https://csc.gov.ae/en/report-an-incident' },
    { id: 'ae-moi-ecrimes', cc: '971', kind: 'app', verified: false, checked: '',
      name: { en: 'MOI UAE (eCrimes platform)', ar: 'وزارة الداخلية (منصة الجرائم الإلكترونية)' },
      url: '',
      source: 'https://csc.gov.ae/en/report-an-incident' },
    { id: 'ae-abu-dhabi-police-aman', cc: '971', kind: 'web', verified: false, checked: '',
      name: { en: 'Abu Dhabi Police Aman', ar: 'خدمة أمان، شرطة أبوظبي' },
      url: '', // official URL not yet found on a government page
      source: 'https://csc.gov.ae/en/report-an-incident' }
  ];
  function reportVisible(cc) {
    return REPORT_CHANNELS.filter(function (c) {
      return c.verified === true && c.cc === cc && (c.kind === 'app' || /^https:\/\//.test(c.url || ''));
    });
  }
  function chName(c) { var l = lang().split('-')[0]; return (c.name && (c.name[l] || c.name.en)) || c.id; }
  function draftText() { var pre = document.getElementById('reportText'); return pre ? pre.textContent || '' : ''; }
  function reportRender() {
    var sec = document.getElementById('reportSection');
    if (!sec) return;
    var box = document.getElementById('satarReportSend');
    if (!box) {
      box = mk('div', { id: 'satarReportSend' });
      var note = sec.querySelector('p.note');
      sec.insertBefore(box, note || null);
    }
    while (box.firstChild) box.removeChild(box.firstChild);
    box.appendChild(mk('h3', null, t('repSendTitle')));
    var list = reportVisible(homeCC());
    var msg = mk('div', { 'class': 'row', id: 'satarReportMsg', 'aria-live': 'polite' });
    if (!list.length) {
      box.appendChild(mk('p', { id: 'satarReportNone' }, t('repSendNone')));
    }
    list.forEach(function (c) {
      if (c.kind === 'app') { box.appendChild(mk('p', null, t('repSendApp', { name: chName(c) }))); return; }
      var b = mk('button', { type: 'button', 'data-channel': c.id }, t('repSendWeb', { name: chName(c) }));
      b.addEventListener('click', function () {
        var text = draftText();
        // Open the tab first, inside the tap, so the browser does not block it; then copy.
        try { window.open(c.url, '_blank', 'noopener,noreferrer'); } catch (e) {}
        var done = function () { msg.textContent = t('repSendCopied'); };
        try { navigator.clipboard.writeText(text).then(done, done); } catch (e) { done(); }
      });
      box.appendChild(b);
    });
    if (box.querySelector('button[data-channel]')) box.appendChild(mk('p', { 'class': 'note' }, t('repSendNote')));
    box.appendChild(msg);
  }
  function reportWatch() {
    var sec = document.getElementById('reportSection');
    if (!sec) return;
    reportRender();
    try { new MutationObserver(function () { if (sec.style.display !== 'none') reportRender(); }).observe(sec, { attributes: true, attributeFilter: ['style', 'hidden'] }); } catch (e) {}
    onLangChange(reportRender);
  }
  /* PLUS-REPORT-END */

  /* PLUS-ASK-START: "Ask someone you trust" under a Dangerous verdict (P36).
     Opens the phone's own share sheet, or copies the text where there is none.
     The person picks who gets it. Links are broken up ("example[.]com") so the
     one who gets it cannot tap them by mistake. */
  var ASK_MAX = 500;
  function askMessage(text) {
    var chars = Array.from(String(text || '').trim());
    var cut = chars.slice(0, ASK_MAX).join('') + (chars.length > ASK_MAX ? '\u2026' : '');
    cut = cut.replace(/(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^\s.\/:@]+\.)+[^\s.\/:@\d]{2,}(?:[\/:?#]\S*)?/gi, function (m) {
      return m.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\./g, '[.]');
    });
    return t('askText') + '\n\n' + cut;
  }
  function askPanel(box, kind, text) {
    var c = afterBox(box, 'satarAsk');
    c.hidden = kind !== 'danger';
    if (c.hidden) return;
    var b = mk('button', { type: 'button', id: 'askBtn' }, t('askBtn'));
    var note = mk('p', { 'class': 'note', role: 'status' }, t('askNote'));
    b.addEventListener('click', function () {
      var msg = askMessage(text), copy = function () {
        try { navigator.clipboard.writeText(msg).then(function () { note.textContent = t('askCopied'); }, function () { note.textContent = t('askFail'); }); }
        catch (e) { note.textContent = t('askFail'); }
      };
      if (typeof navigator.share !== 'function') { copy(); return; }
      // Closing the share sheet is a choice, not a fault.
      try { navigator.share({ text: msg }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); } catch (e) { copy(); }
    });
    c.appendChild(b); c.appendChild(note);
  }
  afterHandlers.splice(1, 0, askPanel); // after the phone "Also:" line
  /* PLUS-ASK-END */

  /* PLUS-EASY-START: easy mode for older users. Larger text everywhere (the
     editions size text in rem, so a larger root size scales the page), the
     second row of home buttons hidden, a bigger check box, the "Already
     tapped it?" steps open, and every verdict read aloud with the edition's
     own speak(). The choice stays on this phone (localStorage 'satar-easy'). */
  var EASY_KEY = 'satar-easy';
  var EASY_CSS = [
    'html.satar-easy { font-size: 1.25rem; }',
    'html.satar-easy #homeNav .mini-grid { display: none; }',
    'html.satar-easy #fwd { min-height: 9rem; font-size: 1.15rem; }',
    'html.satar-easy #checkBtn { font-size: 1.2rem; padding: 0.8rem 1.4rem; }',
    '#satarEasyBtn { display: block; margin: 0 0 12px; font-size: 1.05rem; }'
  ].join('\n');
  var easyBtn = null, easyHint = null;
  function easyOn() { try { return localStorage.getItem(EASY_KEY) === '1'; } catch (e) { return false; } }
  function easyApply() {
    var on = easyOn();
    document.documentElement.classList.toggle('satar-easy', on);
    if (easyBtn) {
      easyBtn.textContent = on ? t('easyOn') : t('easyOff');
      easyBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (easyHint) easyHint.textContent = t('easyHint');
  }
  function easyBuild() {
    if (document.getElementById('satarEasyBtn')) return;
    var st = mk('style', { id: 'satarEasyCss' }, EASY_CSS);
    document.head.appendChild(st);
    easyBtn = mk('button', { type: 'button', id: 'satarEasyBtn' });
    easyHint = mk('p', { 'class': 'note', id: 'satarEasyHint' });
    var anchor = document.getElementById('homeNav') || document.getElementById('checkSection');
    if (anchor && anchor.parentNode) { anchor.parentNode.insertBefore(easyBtn, anchor); anchor.parentNode.insertBefore(easyHint, anchor); }
    else { document.body.insertBefore(easyHint, document.body.firstChild); document.body.insertBefore(easyBtn, easyHint); }
    easyBtn.addEventListener('click', function () {
      try { localStorage.setItem(EASY_KEY, easyOn() ? '0' : '1'); } catch (e) {}
      easyApply();
    });
    easyApply();
    onLangChange(easyApply);
  }
  // A voice for this language that runs on the phone (localService). A network voice would
  // send the spoken verdict, which can hold a number from the message, to the voice vendor.
  function localVoiceFor(l) {
    try {
      var vs = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
      var base = String(l).split('-')[0].toLowerCase();
      for (var i = 0; i < (vs || []).length; i++) {
        if (vs[i] && vs[i].localService === true && String(vs[i].lang || '').toLowerCase().split(/[-_]/)[0] === base) return vs[i];
      }
    } catch (e) {}
    return null;
  }
  function speakLocal(text, l) {
    var v = localVoiceFor(l);
    if (!v) return false;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      try { u.voice = v; } catch (e) {}
      u.lang = v.lang || l;
      u.volume = typeof window.satarVol === 'function' ? window.satarVol() / 100 : 1;
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  // The voice list can load after the page; ask for it early so the first check can use it.
  try { if (window.speechSynthesis) window.speechSynthesis.getVoices(); } catch (e) {}
  function easyAfter(box, kind) {
    var c = afterBox(box, 'satarEasyNote');
    c.hidden = true;
    if (!easyOn() || kind === 'empty') return;
    var p = document.getElementById('satarClickedPanel');
    if (p) p.open = true;
    var text = typeof window.lastVerdictText === 'string' ? window.lastVerdictText : (box ? box.textContent : '');
    var voiced = !!(window.speechSynthesis && text && speakLocal(text, lang()));
    if (!voiced) { c.hidden = false; c.appendChild(mk('p', { 'class': 'note' }, t('easyNoVoice'))); }
  }
  afterHandlers.push(easyAfter);
  /* PLUS-EASY-END */


  /* PLUS-PASTE-START: one-tap Paste. The button and the clipboard read are
     shared in js/paste.js (window.SatarPaste), which every edition loads
     before this file. Paste replaces the box, never checks by itself, and
     any box change clears the old verdict. */
  function clearVerdict() {
    var r = document.getElementById('result');
    if (r) while (r.firstChild) r.removeChild(r.firstChild);
    var plus = document.querySelectorAll('[data-plus="1"]');
    for (var i = 0; i < plus.length; i++) plus[i].hidden = true;
    try { window.lastVerdictText = ''; } catch (e) {}
  }
  function pasteBuild() {
    var box = document.getElementById('fwd');
    if (!box || document.getElementById('satarPasteBtn') || !window.SatarPaste) return;
    var st = mk('style', { id: 'satarPasteCss' },
      '#satarPasteBtn{min-width:44px;min-height:44px;padding:0.6rem 1rem;margin:0.4rem 0;font-size:1rem}' +
      '#satarPasteNote{margin:0.2rem 0}');
    document.head.appendChild(st);
    var paste = window.SatarPaste.attach(box, { t: t, buttonId: 'satarPasteBtn', noteId: 'satarPasteNote', noteClass: 'note', onChange: clearVerdict });
    onLangChange(function () { paste.relabel(); });
  }
  /* PLUS-PASTE-END */

  window.SatarPlus = {
    t: t,
    afterCheck: afterCheck,
    review: review,
    askMessage: askMessage,
    phone: { find: findIntl, home: homeCC, facts: phoneFacts, digits: westernDigits },
    report: { channels: REPORT_CHANNELS, visible: reportVisible, render: reportRender },
    easy: { on: easyOn, apply: easyApply },
    paste: { max: window.SatarPaste ? window.SatarPaste.max : 10000 },
    net: {
      open: function () { if (netUi) netOpen(); },
      snapshot: function () {
        var c = function (x) { return { url: x.url, host: x.host, type: x.type, n: x.n }; };
        return { own: net.own.map(c), other: net.other.map(c), blocked: net.blocked.map(c), dropped: net.dropped };
      },
      text: netText
    }
  };

  netStart();
  var build = function () { netBuild(); phoneSettings(); reportWatch(); easyBuild(); pasteBuild(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
