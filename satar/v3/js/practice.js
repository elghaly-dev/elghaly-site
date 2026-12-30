// Practice: scam or real? (P35). Shows one example, asks, then gives the answer
// and the reason from this edition's own check. Runs on this phone; nothing is
// saved or sent. The examples are Satar's own test messages
// (tests/fixtures/scam-gaps.json): [text, 1 = scam / 0 = real].
(function () {
  'use strict';
  var CASES = {
    en: [
      ["Hi Mum, this is my new number, my old phone broke. Please send money for a taxi, I will pay you back tonight.", 1],
      ["Dad, I changed my number. Urgent, transfer money to this new account now, do not call my old number.", 1],
      ["Earn money from home: like videos and finish simple tasks, pay a small deposit first to unlock your salary.", 1],
      ["Part-time job, daily pay for rating products. Send a training fee today to start earning.", 1],
      ["Send 50 USDT to this address to release your profit, offer ends today.", 1],
      ["Pay in crypto now and double your money in one week, guaranteed returns.", 1],
      ["Bank support: install AnyDesk now and give me the code so I can fix your account.", 1],
      ["Install TeamViewer immediately and share the access code to stop the transfer.", 1],
      ["Install this APK file to update your bank app, do not use the store.", 1],
      ["Package held: pay 2 dollars redelivery charge within 24 hours or it returns.", 1],
      ["My new number is in my signature, call me anytime.", 0],
      ["The office job interview is on Tuesday, bring your CV.", 0],
      ["We talked about crypto prices at lunch, nothing bought.", 0],
      ["I installed AnyDesk for the office.", 0],
      ["The app update is in the official store.", 0],
      ["The parcel arrives tomorrow, no fee.", 0],
      ["My teacher shared a report about crypto payments history", 0],
      ["Can you send me that crypto article?", 0],
      ["Your parcel arrived, no need to pay any fee", 0],
      ["The parcel was delivered, no redelivery fee.", 0]
    ],
    ar: [
      ["يا ماما ده رقمي الجديد، موبايلي وقع في المية. ابعتيلي فلوس بسرعة على الرقم ده ومتتصليش بالقديم.", 1],
      ["يبه هذا رقمي الجديد، جوالي خرب. حوّل لي مبلغ الحين على حسابي الجديد ولا تتصل على القديم.", 1],
      ["وظيفة مهام بسيطة براتب يومي، حوّل رسوم التسجيل الحين وابدأ الشغل.", 1],
      ["ابعت ٥٠ USDT على العنوان ده عشان تستلم أرباحك، العرض بيخلص النهاردة.", 1],
      ["حوّل كريبتو الحين وضاعف فلوسك خلال أسبوع، ربح مضمون.", 1],
      ["أنا من البنك، نزّل AnyDesk دلوقتي واديني الكود عشان أصلح حسابك.", 1],
      ["ثبّت RustDesk الحين وشارك رمز الدخول عشان نوقف التحويل.", 1],
      ["ثبّت ملف APK ده عشان تحدث تطبيق البنك، ومتستخدمش المتجر.", 1],
      ["شحنتك بانتظار، سدّد رسوم التوصيل خلال 24 ساعة وإلا هترجع.", 1],
      ["ده رقمي الجديد حول لي مبلغ", 1],
      ["ده رقمي الجديد، كلمني عليه لما تفضى.", 0],
      ["مقابلة الشغل يوم التلات، هات السيرة الذاتية معاك.", 0],
      ["اتكلمنا عن أسعار الكريبتو على الغدا ومشتريناش حاجة.", 0],
      ["نزلت TeamViewer على كمبيوتر الشغل.", 0],
      ["تحديث التطبيق موجود في المتجر الرسمي.", 0],
      ["الطرد هيوصل بكرة على طول.", 0],
      ["لا تثبّت أي ملف APK يوصلك من حد غريب", 0],
      ["قرأت مقال حول الكريبتو امبارح", 0],
      ["ابعتلي المقال بتاع الكريبتو", 0],
      ["ده رقمي الجديد، هنتكلم حول الرحلة بكرة", 0]
    ]
  };
  var STR = {
    en: { title: 'Practice: scam or real?', scam: 'Scam', real: 'Real', right: 'Right.', wrong: 'Not this time.', isScam: 'This one is a scam.', isReal: 'This one has no scam signs.', next: 'Next example' },
    ar: { title: 'تمرين: نصب ولا حقيقي؟', scam: 'نصب', real: 'حقيقي', right: 'صح.', wrong: 'مش المرة دي.', isScam: 'المسج ده نصب.', isReal: 'المسج ده مفيهوش علامات نصب.', next: 'المثال اللي بعده' }
  };
  function lang() { var l = String(window.LANG || 'en').split('-')[0]; return STR[l] ? l : 'en'; }
  function mk(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  var queue = [], queueLang = '';
  // Every example once, in a new order, before any comes back.
  function nextCase() {
    var l = lang();
    if (!queue.length || queueLang !== l) {
      queueLang = l; queue = CASES[l].slice();
      for (var i = queue.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = queue[i]; queue[i] = queue[j]; queue[j] = x; }
    }
    return queue.pop();
  }
  function render() {
    var box = document.getElementById('prCard');
    if (!box) return;
    var s = STR[lang()], c = nextCase(), l = lang();
    box.textContent = '';
    box.appendChild(mk('summary', '', s.title));
    var q = mk('blockquote', '', c[0]); q.dir = 'auto'; q.lang = l; q.id = 'prText';
    box.appendChild(q);
    var out = mk('div'); out.setAttribute('role', 'status'); out.id = 'prOut';
    var btns = [mk('button', '', s.scam), mk('button', '', s.real)];
    btns.forEach(function (b, i) {
      b.type = 'button'; b.id = i ? 'prReal' : 'prScam';
      b.addEventListener('click', function () {
        if (out.firstChild) return;
        btns.forEach(function (x) { x.disabled = true; });
        var r = window.SatarCheckEngine.classify(window.PATTERNS, c[0]);
        out.appendChild(mk('p', '', ((i === 0) === !!c[1] ? s.right : s.wrong) + ' ' + (c[1] ? s.isScam : s.isReal)));
        out.appendChild(mk('p', 'note', window.T(r.reason)));
        var n = mk('button', 'small', s.next); n.type = 'button'; n.id = 'prNext';
        n.addEventListener('click', render);
        out.appendChild(n);
      });
      box.appendChild(b);
    });
    box.appendChild(out);
  }
  function start() {
    var sec = document.getElementById('checkSection');
    if (!sec || document.getElementById('prCard')) return;
    var box = mk('details'); box.id = 'prCard';
    sec.appendChild(box);
    render();
    try { new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
  }
  window.SatarPractice = { cases: CASES, strings: STR, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
