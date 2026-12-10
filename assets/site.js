/* =====================================================================
   CREDISLAY — SHARED WEBSITE FEATURES
   WhatsApp button, 60-second eligibility checker, English / ಕನ್ನಡ / हिंदी switch.
   Settings live in assets/config.js.
   ===================================================================== */
(function () {
  'use strict';
  var CFG = window.CREDISLAY_CONFIG || {};
  var d = document, body = d.body;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } }
  function lakh(v) { return v >= 1e7 ? '₹' + (v / 1e7).toFixed(v >= 1e8 ? 0 : 2).replace(/\.?0+$/, '') + ' Cr' : '₹' + (v / 1e5).toFixed(v >= 1e6 ? 0 : 1).replace(/\.0$/, '') + ' lakh'; }
  var ICON_WA = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.1-.5-.2-.7.1l-1 1.3c-.2.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.6-.3z"/></svg>';

  /* ---------- Demo mode: enquiry forms are not sent anywhere ---------- */
  if (CFG.demo) {
    var bn = d.createElement('div'); bn.className = 'cs-demo'; bn.setAttribute('role', 'note');
    bn.innerHTML = '<b>Demo preview</b> — nothing you enter is saved or sent.';
    body.insertBefore(bn, body.firstChild);
    var realFetch = window.fetch ? window.fetch.bind(window) : null, n = 0;
    window.fetch = function (url, opts) {
      if (String(url).indexOf('script.google.com') === -1) return realFetch(url, opts);
      var b = {}; try { b = JSON.parse((opts && opts.body) || '{}'); } catch (e) {}
      var t = new Date(), id = (b.formType === 'partner_registration' ? 'CSP' : 'CSL') + '-' + String(t.getFullYear()).slice(2) + ('0' + (t.getMonth() + 1)).slice(-2) + ('0' + t.getDate()).slice(-2) + '-' + ('000' + (++n)).slice(-4);
      return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify({ ok: true, id: id }), { headers: { 'Content-Type': 'application/json' } })); }, 500); });
    };
  }

  /* ---------- WhatsApp button ---------- */
  if (CFG.whatsapp) {
    var wa = d.createElement('a'); wa.className = 'cs-wa';
    wa.href = 'https://wa.me/' + String(CFG.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(CFG.whatsappText || 'Hi Credislay');
    wa.target = '_blank'; wa.rel = 'noopener'; wa.setAttribute('aria-label', 'Chat with Credislay on WhatsApp');
    wa.innerHTML = ICON_WA + '<span data-i18n="wa">Chat on WhatsApp</span>';
    body.appendChild(wa);
  }

  /* ---------- 60-second eligibility checker (homepage) ---------- */
  var el = $('#csElig');
  if (el) {
    var P = { // indicative assumptions only
      'Personal Loan': { k: 'PL', r: [11, 16], n: 60, f: [.45, .55], max: 4e6, inc: 'Net monthly salary / income' },
      'Business Loan': { k: 'BL', r: [15, 22], n: 48, f: [.5, .65], max: 5e7, inc: 'Average monthly business profit' },
      'Loan Against Property': { k: 'LAP', r: [9.5, 12], n: 180, f: [.5, .65], max: 1e8, ltv: .6, inc: 'Net monthly income' },
      'Home Loan': { k: 'HL', r: [8.5, 10], n: 240, f: [.5, .6], max: 1e8, ltv: .8, inc: 'Net monthly income' }
    };
    // Lender policies (no names) from Lenders & Products in the Master Sheet, via the operations script.
    var RATES = null, cfg = window.CREDISLAY_CONFIG || {};
    var useRates = function (o) { if (o && o.ok && o.products) { RATES = o; calc(); } };
    try { var cached = JSON.parse(sessionStorage.getItem('cs_rates') || 'null'); if (cached && Date.now() - cached.t < 15 * 60 * 1000) RATES = cached.o; } catch (e) {}
    if (!RATES && window.CS_RATES_SNAPSHOT) RATES = window.CS_RATES_SNAPSHOT;
    if (cfg.ratesUrl && !cfg.demo) fetch(cfg.ratesUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'publicRates' }) })
      .then(function (r) { return r.json(); }).then(function (o) { if (o && o.ok) { try { sessionStorage.setItem('cs_rates', JSON.stringify({ t: Date.now(), o: o })); } catch (e) {} useRates(o); } }).catch(function () {});
    // Best programme per lender for this income and EMIs. Returns [{roi, amt}] sorted by rate, then amount.
    var matchLenders = function (p, inc, emi, prop) {
      var list = RATES && RATES.products && RATES.products[p.k]; if (!list || !list.length) return null;
      var out = [];
      list.forEach(function (progs) {
        var best = null;
        progs.forEach(function (g) {
          if (g.minInc != null && inc < g.minInc * 1000) return;
          var foir = (g.foir != null ? g.foir / 100 : p.f[1]), n = g.ten || p.n, rate = g.roi != null ? g.roi : p.r[1];
          var room = inc * foir - emi; if (room <= 0) return;
          var amt = pv(room, rate, n);
          if (g.maxT != null) amt = Math.min(amt, g.maxT * 1e5);
          if (p.ltv && prop > 0) {
            var ltv = g.ltv != null ? g.ltv / 100 : p.ltv;
            if (p.k === 'HL') ltv = Math.min(ltv, amt <= 3e6 ? .9 : amt <= 7.5e6 ? .8 : .75);
            amt = Math.min(amt, prop * ltv);
          }
          amt = Math.min(amt, p.max);
          if (amt < Math.max(50000, g.minT != null ? g.minT * 1e5 : 0)) return;
          var x = { roi: g.roi, n: n, amt: Math.floor(amt / 1e4) * 1e4 };
          if (!best || (x.roi != null && (best.roi == null || x.roi < best.roi)) || (x.roi === best.roi && x.amt > best.amt)) best = x;
        });
        if (best) out.push(best);
      });
      out.sort(function (a, b) { return (a.roi == null) - (b.roi == null) || (a.roi || 0) - (b.roi || 0) || b.amt - a.amt; });
      return out;
    };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var type = 'Personal Loan';
    var pv = function (emi, rate, n) { var r = rate / 1200; return emi * (1 - Math.pow(1 + r, -n)) / r; };
    var calc = function () {
      var p = P[type], inc = +$('#csInc', el).value || 0, emi = +$('#csEmi', el).value || 0, prop = +$('#csProp', el).value || 0;
      $('#csIncL', el).textContent = p.inc; $('#csPropWrap', el).hidden = !p.ltv;
      var out = $('#csRange', el), msg = $('#csMsg', el), go = $('#csGo', el), box = $('#csLenders', el);
      if (box) box.innerHTML = '';
      if (inc < 10000) { out.textContent = '—'; msg.textContent = 'Enter your monthly income to see an estimate.'; go.hidden = true; return; }
      var M = box ? matchLenders(p, inc, emi, prop) : null;
      if (M) {
        if (!M.length) { out.textContent = 'Let\'s talk'; msg.textContent = 'No lender matches this income and EMIs yet. A co-applicant, a longer tenure or a secured loan could help — our team can suggest options.'; go.hidden = false; go.dataset.amt = ''; return; }
        // Three lowest-rate lenders that publish a rate; EMI is for the amount all three can lend.
        var top = M.filter(function (x) { return x.roi != null; }).slice(0, 3);
        if (!top.length) { var hi0 = Math.max.apply(null, M.map(function (x) { return x.amt; })); out.textContent = lakh(hi0); msg.textContent = 'Lenders match your income. Our team will confirm their rates and EMIs.'; go.hidden = false; go.dataset.amt = String(hi0); return; }
        var loan = Math.min.apply(null, top.map(function (x) { return x.amt; }));
        var emiOf = function (x) { var r = x.roi / 1200; return Math.round(loan * r / (1 - Math.pow(1 + r, -x.n)) / 100) * 100; };
        out.textContent = lakh(loan);
        msg.textContent = 'EMI per month for ' + lakh(loan) + '. Indicative only.';
        box.innerHTML = top.map(function (x, i) {
          return '<div class="cs-lrow"><b>Lender ' + (i + 1) + '</b><span class="cs-roi">ROI ' + esc(x.roi) + '%</span><span class="cs-amt">EMI ₹' + emiOf(x).toLocaleString('en-IN') + '</span><span class="cs-ten">' + (x.n % 12 ? x.n + ' months' : (x.n / 12) + (x.n === 12 ? ' year' : ' years')) + '</span></div>';
        }).join('');
        go.hidden = false; go.dataset.amt = String(loan); return;
      }
      var lo = pv(inc * p.f[0] - emi, p.r[1], p.n), hi = pv(inc * p.f[1] - emi, p.r[0], p.n);
      if (p.ltv && prop > 0) { lo = Math.min(lo, prop * (p.ltv - .1)); hi = Math.min(hi, prop * p.ltv); }
      lo = Math.min(lo, p.max); hi = Math.min(hi, p.max);
      if (hi < 50000) { out.textContent = 'Let\'s talk'; msg.textContent = 'Your current EMIs use most of your income. A longer tenure, a co-applicant or a secured loan could help — our team can suggest options.'; go.hidden = false; go.dataset.amt = ''; return; }
      lo = Math.max(0, Math.floor(lo / 1e4) * 1e4); hi = Math.floor(hi / 1e4) * 1e4;
      out.textContent = lakh(lo) + ' – ' + lakh(hi);
      msg.textContent = 'Indicative only, assuming ' + p.r[0] + '–' + p.r[1] + '% interest over ' + (p.n / 12) + ' years' + (p.ltv ? ' and up to ' + Math.round(p.ltv * 100) + '% of property value' : '') + '. Lenders decide after checking your credit report, documents and their own policy.';
      go.hidden = false; go.dataset.amt = String(Math.round((lo + hi) / 2 / 1e4) * 1e4);
    };
    $$('.cs-seg button', el).forEach(function (b) { b.addEventListener('click', function () { $$('.cs-seg button', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); type = b.dataset.type; calc(); }); });
    $$('input', el).forEach(function (i) { i.addEventListener('input', calc); });
    $('#csGo', el).addEventListener('click', function () {
      var f = $('#leadForm'), sel = f && f.querySelector('select[name=loanType]'), amt = f && f.querySelector('[name=amount]');
      if (sel) sel.value = type; if (amt && this.dataset.amt) amt.value = this.dataset.amt;
      var c = $('#apply'); if (c) { c.classList.remove('done'); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { var x = f && f.querySelector('[name=employment]'); if (x) x.focus({ preventScroll: true }); }, 500); }
    });
    calc();
  }

  /* ---------- Languages: English / ಕನ್ನಡ / हिंदी (main homepage text) ---------- */
  var I18N = {
    hi: { nav_loans: 'लोन प्रोडक्ट्स', nav_elig: 'पात्रता जांच', nav_compare: 'तुलना करें', nav_tools: 'कैलकुलेटर', nav_docs: 'दस्तावेज़', nav_process: 'यह कैसे काम करता है', nav_faq: 'सवाल-जवाब', login: 'लॉगिन', check_elig: 'पात्रता जांचें', eyebrow: 'व्यक्तियों और व्यवसायों के लिए लोन सहायता', h1a: 'आपकी वित्तीय ज़रूरतें।', h1b: 'हमारे लोन समाधान।', lead: 'पर्सनल लोन, बिज़नेस लोन, प्रॉपर्टी पर लोन और होम लोन — विनियमित बैंकों और NBFC के विकल्प देखें, पात्रता, दस्तावेज़ और आवेदन में पूरी मदद के साथ।', start: 'अपनी पूछताछ शुरू करें', calc: 'EMI कैलकुलेट करें', chip_pl: 'पर्सनल लोन', chip_bl: 'बिज़नेस लोन', chip_lap: 'प्रॉपर्टी पर लोन', chip_hl: 'होम लोन', trust1: 'आवेदन में मार्गदर्शन', trust2: 'विनियमित लेंडिंग पार्टनर', trust3: 'अगले कदम साफ़-साफ़', form_title: 'अपनी लोन पूछताछ शुरू करें', form_pill: '2 मिनट का फ़ॉर्म', l_type: 'आपको किस तरह का लोन चाहिए?', l_amount: 'लोन राशि (₹)', l_emp: 'रोज़गार का प्रकार', l_city: 'शहर', l_name: 'पूरा नाम', l_phone: 'मोबाइल नंबर', submit: 'पूछताछ भेजें', lenders: 'बैंक और NBFC जिनके साथ हम काम करते हैं', mb_call: 'कॉल करें', mb_enquire: 'पूछताछ करें', elig_title: '60 सेकंड में अपनी लोन पात्रता जानें', elig_sub: 'अनुमानित राशि देखें — इससे आपके क्रेडिट स्कोर पर कोई असर नहीं पड़ता।', loans_title: 'हम चार तरह से आपकी मदद कर सकते हैं', wa: 'WhatsApp पर बात करें' },
    kn: { nav_loans: 'ಸಾಲ ಸೌಲಭ್ಯಗಳು', nav_elig: 'ಅರ್ಹತೆ ಪರಿಶೀಲನೆ', nav_compare: 'ಹೋಲಿಸಿ', nav_tools: 'ಕ್ಯಾಲ್ಕುಲೇಟರ್‌ಗಳು', nav_docs: 'ದಾಖಲೆಗಳು', nav_process: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ', nav_faq: 'ಪ್ರಶ್ನೋತ್ತರಗಳು', login: 'ಲಾಗಿನ್', check_elig: 'ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಿ', eyebrow: 'ವ್ಯಕ್ತಿಗಳು ಮತ್ತು ಉದ್ಯಮಗಳಿಗೆ ಸಾಲ ನೆರವು', h1a: 'ನಿಮ್ಮ ಹಣಕಾಸು ಅಗತ್ಯಗಳು.', h1b: 'ನಮ್ಮ ಸಾಲ ಪರಿಹಾರಗಳು.', lead: 'ವೈಯಕ್ತಿಕ ಸಾಲ, ವ್ಯಾಪಾರ ಸಾಲ, ಆಸ್ತಿ ಮೇಲಿನ ಸಾಲ ಮತ್ತು ಗೃಹ ಸಾಲ — ನಿಯಂತ್ರಿತ ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು NBFCಗಳ ಆಯ್ಕೆಗಳನ್ನು ನೋಡಿ; ಅರ್ಹತೆ, ದಾಖಲೆಗಳು ಮತ್ತು ಅರ್ಜಿಗೆ ಸಂಪೂರ್ಣ ಮಾರ್ಗದರ್ಶನದೊಂದಿಗೆ.', start: 'ನಿಮ್ಮ ವಿಚಾರಣೆ ಆರಂಭಿಸಿ', calc: 'EMI ಲೆಕ್ಕ ಹಾಕಿ', chip_pl: 'ವೈಯಕ್ತಿಕ ಸಾಲ', chip_bl: 'ವ್ಯಾಪಾರ ಸಾಲ', chip_lap: 'ಆಸ್ತಿ ಮೇಲಿನ ಸಾಲ', chip_hl: 'ಗೃಹ ಸಾಲ', trust1: 'ಅರ್ಜಿಗೆ ಮಾರ್ಗದರ್ಶನ', trust2: 'ನಿಯಂತ್ರಿತ ಸಾಲದಾತ ಪಾಲುದಾರರು', trust3: 'ಸ್ಪಷ್ಟ ಮುಂದಿನ ಹಂತಗಳು', form_title: 'ನಿಮ್ಮ ಸಾಲ ವಿಚಾರಣೆ ಆರಂಭಿಸಿ', form_pill: '2 ನಿಮಿಷದ ಫಾರ್ಮ್', l_type: 'ನಿಮಗೆ ಯಾವ ರೀತಿಯ ಸಾಲ ಬೇಕು?', l_amount: 'ಸಾಲದ ಮೊತ್ತ (₹)', l_emp: 'ಉದ್ಯೋಗದ ಪ್ರಕಾರ', l_city: 'ನಗರ', l_name: 'ಪೂರ್ಣ ಹೆಸರು', l_phone: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', submit: 'ವಿಚಾರಣೆ ಕಳುಹಿಸಿ', lenders: 'ನಾವು ಕೆಲಸ ಮಾಡುವ ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು NBFCಗಳು', mb_call: 'ಕರೆ ಮಾಡಿ', mb_enquire: 'ವಿಚಾರಿಸಿ', elig_title: '60 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ನಿಮ್ಮ ಸಾಲ ಅರ್ಹತೆ ತಿಳಿಯಿರಿ', elig_sub: 'ಅಂದಾಜು ಮೊತ್ತ ನೋಡಿ — ಇದರಿಂದ ನಿಮ್ಮ ಕ್ರೆಡಿಟ್ ಸ್ಕೋರ್‌ಗೆ ಯಾವುದೇ ಪರಿಣಾಮವಿಲ್ಲ.', loans_title: 'ನಾವು ನಾಲ್ಕು ರೀತಿಯಲ್ಲಿ ನಿಮಗೆ ಸಹಾಯ ಮಾಡಬಹುದು', wa: 'WhatsApp ನಲ್ಲಿ ಮಾತನಾಡಿ' }
  };
  var cur = 'en';
  function applyLang(l) {
    cur = I18N[l] ? l : 'en';
    $$('[data-i18n]').forEach(function (n) { if (n._en === undefined) n._en = n.textContent; var t = cur !== 'en' && I18N[cur][n.getAttribute('data-i18n')]; n.textContent = t || n._en; });
    d.documentElement.lang = cur;
    $$('.cs-lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.l === cur); });
    ls('cs_lang', cur);
  }
  if ($('[data-i18n=h1a]')) {
    var bar = $('.topbar .container');
    if (bar) {
      var sw = d.createElement('div'); sw.className = 'cs-lang'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Language');
      sw.innerHTML = '<button type="button" data-l="en" lang="en">EN</button><button type="button" data-l="kn" lang="kn">ಕನ್ನಡ</button><button type="button" data-l="hi" lang="hi">हिंदी</button>';
      bar.insertBefore(sw, $('.topcall', bar)); body.classList.add('cs-has-lang');
      sw.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) applyLang(b.dataset.l); });
    }
    applyLang(ls('cs_lang') || 'en');
  }
})();
