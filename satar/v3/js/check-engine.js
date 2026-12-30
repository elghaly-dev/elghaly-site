// Shared pattern-check engine (redesign step 5). Every edition used to carry
// this logic inline; it now loads this file and passes its own PATTERNS.
// Behaviour is unchanged: the code below is the editions' code with PATTERNS
// as a parameter and the verdict strings returned as I18N keys. It touches
// no page, storage or network.
(function (root) {
  function matchAny(PATTERNS, group, text, latinLower) {
    var pats = PATTERNS[group];
    for (var i = 0; i < pats.length; i++) {
      var sources = [text, latinLower];
      for (var s = 0; s < sources.length; s++) {
        var src = sources[s];
        var m = pats[i].exec(src);
        if (!m) continue;
        // Do not treat the domain in an email address as a link.
        if (group === 'link' && m.index > 0 && src.charAt(m.index - 1) === '@') continue;
        return true;
      }
    }
    return false;
  }

  // Latin, Cyrillic and Arabic letters: a match grows to its whole word.
  // Chinese has no spaces, so a Chinese match stays as matched.
  var WORD_CH = /[A-Za-z0-9_\u00C0-\u024F\u0400-\u04FF\u0610-\u061A\u0620-\u0669\u066E-\u06D3\u06D5-\u06FF]/;

  function wholeWord(src, start, end, isUrl) {
    while (start > 0 && WORD_CH.test(src.charAt(start - 1))) start--;
    while (end < src.length && (isUrl ? !/\s/.test(src.charAt(end)) : WORD_CH.test(src.charAt(end)))) end++;
    var w = src.slice(start, end);
    return w.length > 60 ? w.slice(0, 57) + '...' : w;
  }

  function matchWords(PATTERNS, group, text, latinLower, out) {
    var pats = PATTERNS[group];
    for (var i = 0; i < pats.length; i++) {
      var src = text, m = pats[i].exec(text);
      if (!m) { src = latinLower; m = pats[i].exec(latinLower); }
      if (!m) continue;
      if (group === 'link' && m.index > 0 && src.charAt(m.index - 1) === '@') continue;
      var w = wholeWord(src, m.index, m.index + m[0].length, /^(https?:\/\/|www\.)/i.test(m[0]) || /\./.test(m[0]));
      if (w && out.indexOf(w) < 0) out.push(w);
    }
    return out;
  }

  // lookalike(text) -> true when a link in the text imitates a known brand's address: digits or
  // foreign letters put for letters (paypa1.com, xn-- addresses that read as a brand), a brand as a
  // subdomain of another site (paypal.login-check.com), or a brand with a trust word added
  // (paypal-secure-login.com). Names that are also ordinary words need the trust word every time.
  // A foreign-script address by itself is not a finding: many real sites have one.
  var LOOK_REAL = { paypal: ['paypal.com', 'paypal.me'], google: [], icloud: ['icloud.com'], microsoft: ['microsoft.com'],
    amazon: [], facebook: ['facebook.com'], instagram: ['instagram.com'], whatsapp: ['whatsapp.com'], netflix: ['netflix.com'],
    binance: ['binance.com'], mastercard: ['mastercard.com'], fawry: ['fawry.com'], instapay: ['instapay.eg'], vodafone: [],
    etisalat: ['etisalat.eg', 'etisalat.ae'], aramex: ['aramex.com'], dhl: [], fedex: ['fedex.com'],
    alrajhi: ['alrajhibank.com.sa'], stcpay: ['stcpay.com.sa'], banquemisr: ['banquemisr.com'],
    apple: ['apple.com'], visa: [], orange: [], ups: ['ups.com'], emirates: ['emirates.com'], cib: ['cibeg.com'], nbe: ['nbe.com.eg'] };
  var LOOK_WORDS = { apple: 1, visa: 1, orange: 1, ups: 1, emirates: 1, cib: 1, nbe: 1 };
  var LOOK_TRUST = /^(?:secure|security|login|signin|logon|verify|verification|support|account|accounts|update|confirm|refund|wallet|billing|unlock|alert|alerts|track|tracking|redelivery|customs|prize|winner|gift|reward|rewards|bonus|id)$/;
  // The registrable name: "bbc" in news.bbc.co.uk. Two-part endings are com.eg, co.uk and the like.
  function lookOwnerIndex(labels) {
    var n = labels.length;
    return n > 2 && labels[n - 1].length === 2 && /^(?:com|co|net|org|gov|edu|ac)$/.test(labels[n - 2]) ? n - 3 : n - 2;
  }
  // Cyrillic and Greek letters that look like Latin ones.
  var LOOK_CONF = { '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'y', '\u0445': 'x', '\u0456': 'i', '\u0458': 'j', '\u0455': 's', '\u04cf': 'l', '\u0501': 'd', '\u051b': 'q', '\u051d': 'w', '\u03bf': 'o', '\u03b1': 'a', '\u03c1': 'p', '\u03bd': 'v' };
  // Punycode label to text (RFC 3492); returns the label unchanged when it is not valid.
  function lookDecode(label) {
    if (label.slice(0, 4) !== 'xn--') return label;
    var s = label.slice(4), cut = s.lastIndexOf('-'), out = cut > 0 ? s.slice(0, cut).split('') : [];
    var n = 128, i = 0, bias = 72, p = cut > 0 ? cut + 1 : 0;
    while (p < s.length) {
      var old = i, w = 1;
      for (var k = 36; ; k += 36) {
        var c = s.charCodeAt(p++), d = c >= 97 && c <= 122 ? c - 97 : c >= 48 && c <= 57 ? c - 22 : 99;
        if (d > 35) return label;
        i += d * w;
        var t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
        if (d < t) break;
        w *= 36 - t;
      }
      var len = out.length + 1, delta = old === 0 ? Math.floor((i - old) / 700) : (i - old) >> 1, b = 0;
      delta += Math.floor(delta / len);
      while (delta > 455) { delta = Math.floor(delta / 35); b += 36; }
      bias = b + Math.floor(36 * delta / (delta + 38));
      n += Math.floor(i / len); i %= len;
      if (n > 0xffff) return label;
      out.splice(i++, 0, String.fromCharCode(n));
    }
    return out.join('');
  }
  function lookLetters(label) {
    return label.replace(/[\u0370-\u052f]/g, function (c) { return LOOK_CONF[c] || c; });
  }
  function lookPlain(label) {
    return label.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
  }
  function lookHosts(text) {
    var out = [], re = /(?:^|[^a-z0-9@._\u0370-\u052f-])((?:[a-z0-9\u0370-\u052f-]+\.)+[a-z\u0400-\u04ff][a-z0-9\u0400-\u04ff-]{1,23})(?![a-z0-9@-])/gi, m;
    while ((m = re.exec(text))) { out.push(m[1].toLowerCase()); re.lastIndex--; }
    return out;
  }
  function lookalike(text) {
    var hosts = lookHosts(String(text || ''));
    for (var h = 0; h < hosts.length; h++) {
      var labels = hosts[h].split('.').map(lookDecode), own = lookOwnerIndex(labels);
      for (var brand in LOOK_REAL) {
        var host = hosts[h], real = LOOK_REAL[brand].some(function (d) { return host === d || host.slice(-(d.length + 1)) === '.' + d; });
        if (real || labels[own] === brand) continue; // the brand's own name on any ending is not judged here
        for (var l = 0; l <= own; l++) {
          var lab = labels[l], same = lookLetters(lab), plain = lookPlain(same);
          if (plain === brand && lab !== brand && (same !== lab || !LOOK_WORDS[brand] || /[015]/.test(lab))) return true;
          var parts = plain.split(/[-_]/), rest = parts.filter(function (x) { return x !== brand; });
          var trust = rest.some(function (x) { return LOOK_TRUST.test(x); });
          if (parts.length > 1 && rest.length < parts.length && trust) return true;
          if (lab === brand && l < own && labels.slice(l + 1, own + 1).some(function (x) {
            return x.split(/[-_]/).some(function (y) { return LOOK_TRUST.test(y); });
          })) return true;
          // paypal.com.evil.net: the brand's whole address in front of another site's.
          if (lab === brand && l + 1 < own && /^(?:com|net|org)$/.test(labels[l + 1])) return true;
        }
      }
    }
    return false;
  }

  // classify(PATTERNS, text) -> { kind, title, reason, action, groups }.
  // title, reason and action are I18N keys; kind is danger, unknown or clear.
  function classify(PATTERNS, text) {
    var latinLower = text.toLowerCase();
      var hasCode = matchAny(PATTERNS, 'code', text, latinLower);
      var asksSend = matchAny(PATTERNS, 'send', text, latinLower);
      var hasLink = matchAny(PATTERNS, 'link', text, latinLower);
      var urgent = matchAny(PATTERNS, 'urgent', text, latinLower);
      var money = matchAny(PATTERNS, 'money', text, latinLower);
      var act = matchAny(PATTERNS, 'act', text, latinLower);
      var isBank = matchAny(PATTERNS, 'bank', text, latinLower);
      var asksCall = matchAny(PATTERNS, 'call', text, latinLower);
      // Warnings and small talk ("do not install any APK", "no fee", "an article about crypto") are cut
      // out for the scam rows. Just the negated words go, so "do not wait, install this APK" still counts.
      var scamText = text.replace(/\b(?:do not|don['’]?t|never|avoid|should not|shouldn['’]?t|must not)\s+(?:ever\s+|be\s+)?(?:(?:open|click|tap|trust|accept)\s*(?:,|or|and)\s*)?(?:install|download|send|pay|transfer)(?:ed|ing|ring)?\b(?:\s*(?:,|or|and)\s*(?:install|download|send|pay|transfer)(?:ing|ring)?\b)*(?:\s+(?:any|apps?|like|or|and|anydesk|teamviewer|rustdesk|quicksupport)\b)*|\b(?:no need|nothing|not have|don['’]?t have|not need|don['’]?t need)\s+to\s+pay\b|\b(?:no|without|without any)\s+(?:extra\s+|redelivery\s+|delivery\s+)*(?:fees?|charges?)\b|\binstall(?:ing)?\s+(?:apps?\s+)?(?:\w{4}\s+)?from\s+(?:the\s+)?(?:official\s+(?:app\s+)?store|google play|app store|play store)|\bsend\s+(?:(?:me|us|you|the|that|this|a|an|your|my|crypto)\s+){0,5}(?:article|report|news|video|homework|notes)\b/gi, ' ')
        .replace(/(?:无需|无须|不用|不必|免|不收|没有|无)(?:支付|缴纳|付|收取|交)?(?:任何|额外)?(?:重新)?(?:派送费|海关费用|关税|费用)|(?:不要|请勿|切勿|勿|别)(?:再|随便|轻易)?(?:向(?:任何人|陌生人|他人))?(?:安装|下载|发送|转账|汇款|付款|支付|打钱|转)(?:(?:和|或|、)(?:安装|下载|发送|转账|汇款|付款|支付))*|(?:文章|新闻|视频|报道)[^。！？!?]{0,3}(?:发送|转)给|(?:отправ(?:ь|ьте)|пришли(?:те)?)\s+(?:мне\s+)?(?:статью|новость|видео|отч[её]т)|(?:таможенный сбор|плата за (?:повторную )?доставку)\s+не\s+(?:требуется|нужен|нужна|взимается)/gi, ' ') // Chinese and Russian: warnings and no-fee notices [VERIFY: native review]
        .replace(/(?:อย่า|ห้าม|ไม่ต้อง|ไม่ควร)(?:ติดตั้ง|ดาวน์โหลด|โอน|ส่ง|จ่าย|ชำระ)|(?:इंस्टॉल|डाउनलोड|ट्रांसफर|भुगतान)\s+(?:न|ना|मत)\s+कर[^\s,।.!?]*|(?:न|ना|मत)\s+भेज[^\s,।.!?]*|(?:انسٹال|ڈاؤن لوڈ|منتقل|ادا|ادائیگی)\s+(?:نہ|مت)\s+کر[^\s،۔.!?]*|(?:نہ|مت)\s+بھیج[^\s،۔.!?]*|\b(?:jangan|tidak perlu|tak perlu)\s+(?:pernah\s+|sesekali\s+|sekali-kali\s+)?(?:instal|pasang|unduh|muat turun|kirim|hantar|transfer|bayar|pindahkan|pindah)\b|\b(?:tanpa|tiada|tidak ada|bebas)\s+(?:biaya|caj|bayaran|duti|yuran)(?:\s+(?:bea cukai|kastam|penghantaran|pengiriman))?|\bmoenie\s+(?:(?!nie\b|wag\b)[^\s,.!?]+\s+){0,3}(?:installeer|laai|stuur|betaal|oordra)\b|\b(?:kada|kar)\s+(?:ka|ki|ku)\s+(?:sauke|sanya|aika|tura|biya)\b|\b[ea][^\s,.!?]*kwala\b|má\s+ṣe\s+(?:fi\s+)?(?:[^\s,.!?]+\s+){0,2}(?:sori|ránṣẹ́|gbasilẹ|san)/gi, ' ') // Thai to Afrikaans: warnings and no-fee notices [VERIFY: native review]
        .replace(/\b(?:no hay|sin|no tiene|no cobramos)\s+(?:ning[uú]n[oa]?\s+)?(?:gastos|cuotas?|tarifas?|impuestos|costes?|tasas?)\b|\b(?:no|nunca)\s+(?:env[ií]|transf|mand|pag|instal|descarg)[^\s,.!?]*|\b(?:sem|não há|não tem)\s+(?:taxas?|direitos|custos|despesas)\b|\b(?:não|nunca)\s+(?:envi|transf|mand|pag|instal|baix|descarreg)[^\s,.!?]*|\b(?:sans|pas de|aucuns?)\s+frais\b|\b(?:ne\s+|n[^\sa-z])(?:install|téléchar|envo|transf|vire|pay|vers)[^\s,.!?]*|\bkeine\s+(?:zoll|versand|liefer|zusatz)?(?:gebühr(?:en)?|kosten)|\b(?:installier|lade|zahl|send|schick)[^\s,.!?]*\s+(?:sie\s+)?(?:niemals|nie|kein(?:e|en)?|nicht)(?=[\s,.!?]|$)|(?:überweis)[^\s,.!?]*\s+(?:sie\s+)?(?:niemals|nie|kein(?:e|en)?|nicht)(?=[\s,.!?]|$)|(?:\u05d0\u05d9\u05df|\u05dc\u05dc\u05d0)\s+\u05d3\u05de\u05d9|\u05d0\u05dc\s+\u05ea(?:\u05e9\u05dc\u05d7|\u05e2\u05d1\u05d9\u05e8|\u05e9\u05dc\u05de|\u05ea\u05e7\u05d9\u05e0|\u05d5\u05e8\u05d9\u05d3)[^\s,.!?]*|(?:再配達料金?|配達料金?|関税)(?:は|が)(?:\u7121\u6599|かかりません|不要)|(?:インストール|ダウンロード)しないで|(?:재배송비|배송비|관세)(?:는|가|은)?\s*(?:없|\ubb34\ub8cc)[^\s,.!?]*|(?:사진|영상|기사)[을를]?\s*보내[^\s,.!?]*|(?:설치|다운로드|송금)하지\s*마[^\s,.!?]*|보내지\s*마[^\s,.!?]*/gi, ' ') // Spanish to Korean: warnings and no-fee notices [VERIFY: native review]
        .replace(/(?:^|[^\u0621-\u0652])(?:(?:لا|ما|بلاش|أوعى|اوعى|أوعي|اوعي)\s+ت|مت)(?:ثب|نز|حم|رسل|بعت|حو|دفع|سد)[\u0621-\u0652]*(?:\s+(?:أي|anydesk|teamviewer|rustdesk|quicksupport)(?=\s|$))*|(?:نزّل|نزل|ثبّت|ثبت|حمّل|حمل)[\u0621-\u0652]*\s+(?:التطبيقات\s+|التطبيق\s+|تطبيقات\s+)?(?:[\u0621-\u064A]{2,3}\s+)?من\s+(?:ال)?متجر|(?:مقال|مقالة|مقالات|تقرير|خبر|أخبار|فيديو|كتاب|محاضرة|ندوة|نقاش|سؤال|معلومات|كلام|[نت]تكلم|اتكلمنا|تكلمنا|نتحدث)\s+حول(?=\s)(?!\s+(?:لي|المبلغ|الفلوس|[0-9٠-٩]))|ابعت[\u0621-\u0652]*\s+(?:لي\s+)?(?:ال)?(?:مقال|تقرير|فيديو|خبر)/gi, ' ');
      var scamLower = scamText.toLowerCase();
      var scamNewNum = matchAny(PATTERNS, 'scamNewNum', scamText, scamLower);
      var scamRemote = matchAny(PATTERNS, 'scamRemote', scamText, scamLower);
      var scamRemoteCtx = matchAny(PATTERNS, 'scamRemoteCtx', scamText, scamLower);
      var scamInstall = matchAny(PATTERNS, 'scamInstall', scamText, scamLower);
      var scamApk = matchAny(PATTERNS, 'scamApk', scamText, scamLower);
      var scamJob = matchAny(PATTERNS, 'scamJob', scamText, scamLower);
      var scamJobFee = matchAny(PATTERNS, 'scamJobFee', scamText, scamLower);
      var scamCrypto = matchAny(PATTERNS, 'scamCrypto', scamText, scamLower);
      var scamPay = matchAny(PATTERNS, 'scamPay', scamText, scamLower);
      var scamParcel = matchAny(PATTERNS, 'scamParcel', scamText, scamLower);
      var scamParcelFee = matchAny(PATTERNS, 'scamParcelFee', scamText, scamLower);
      var scamMoneyAsk = matchAny(PATTERNS, 'scamMoneyAsk', scamText, scamLower);
      var kind, title, reason, action, groups = [];
      if (hasCode && asksSend) {
        kind = 'danger'; title = 'vDanger'; reason = 'rCode'; action = 'aCode'; groups = ['code', 'send'];
      } else if (lookalike(text)) {
        kind = 'danger'; title = 'vDanger'; reason = 'rLookalike'; action = 'aLinkUrg'; groups = ['link'];
      } else if (hasLink && urgent) {
        kind = 'danger'; title = 'vDanger'; reason = 'rLinkUrg'; action = 'aLinkUrg'; groups = ['link', 'urgent'];
      } else if (hasCode && urgent) {
        kind = 'danger'; title = 'vDanger'; reason = 'rCode'; action = 'aCode'; groups = ['code', 'urgent'];
      } else if (scamApk) {
        kind = 'danger'; title = 'vDanger'; reason = 'rLinkUrg'; action = 'aLinkUrg'; groups = ['scamApk'];
      } else if (scamNewNum && (money || scamMoneyAsk)) {
        kind = 'danger'; title = 'vDanger'; reason = 'rMoney'; action = 'aMoney'; groups = ['scamNewNum', 'scamMoneyAsk'];
      } else if (scamRemote && (isBank || money || hasCode || scamInstall)) {
        kind = 'danger'; title = 'vDanger'; reason = 'rBank'; action = 'aBank'; groups = ['scamRemote', 'scamInstall'];
      } else if (scamJob && (scamJobFee || scamCrypto)) {
        kind = 'danger'; title = 'vDanger'; reason = 'rMoney'; action = 'aMoney'; groups = ['scamJob', 'scamJobFee'];
      } else if (scamCrypto && scamPay) {
        kind = 'danger'; title = 'vDanger'; reason = 'rMoney'; action = 'aMoney'; groups = ['scamCrypto', 'scamPay'];
      } else if (scamParcel && scamParcelFee) {
        kind = 'danger'; title = 'vDanger'; reason = 'rMoney'; action = 'aMoney'; groups = ['scamParcel', 'scamParcelFee'];
      } else if (money) {
        kind = 'danger'; title = 'vDanger'; reason = 'rMoney'; action = 'aMoney'; groups = ['money'];
      } else if ((isBank && (urgent || asksCall || hasLink || act)) || (urgent && asksCall)) {
        kind = 'danger'; title = 'vDanger'; reason = 'rBank'; action = 'aBank'; groups = ['bank', 'call', 'urgent', 'link', 'act'];
      } else if (scamNewNum || scamJob || (scamRemote && scamRemoteCtx)) {
        kind = 'unknown'; title = 'vUnknown'; reason = 'rUrgent'; action = 'aUrgent'; groups = ['scamNewNum', 'scamJob', 'scamRemote'];
      } else if (urgent) {
        kind = 'unknown'; title = 'vUnknown'; reason = 'rUrgent'; action = 'aUrgent'; groups = ['urgent'];
      } else if (hasLink || act) {
        kind = 'unknown'; title = 'vUnknown'; reason = 'rLink'; action = 'aLink'; groups = ['link', 'act'];
      } else {
        kind = 'clear'; title = 'vClear'; reason = 'rClear'; action = 'aClear';
      }
    return { kind: kind, title: title, reason: reason, action: action, groups: groups };
  }

  root.SatarCheckEngine = { matchAny: matchAny, matchWords: matchWords, wholeWord: wholeWord, classify: classify, lookalike: lookalike };
})(typeof self !== 'undefined' ? self : this);
