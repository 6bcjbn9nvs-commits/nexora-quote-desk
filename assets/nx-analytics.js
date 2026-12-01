/* Nexora Labs — 이용 흐름 계측 (GA4 + Microsoft Clarity)
   목적: 방문자가 어느 화면·어느 버튼에서 멈추고 이탈하는지 실측.
   원칙: 입력한 값(금액·상호·이름·이메일)은 전혀 읽지 않고 전송하지 않는다. 이벤트 이름·위치만 보낸다. */
(function () {
  if (window.__nxAnalytics) return;
  window.__nxAnalytics = 1;

  /* 내부 QA·캡처 트래픽 제외 — ?qa= / ?v= / ?shot= / ?nx_skip=1 또는 /qa/ 경로면
     GA4·Clarity로 아무것도 보내지 않는다. 일반 방문·UTM 유입은 그대로 계측한다. */
  var isQA = false;
  try {
    var qs = window.location.search || '';
    var pth = window.location.pathname || '';
    isQA = /(?:^|[?&])(qa|v|shot|nx_skip)=/.test(qs) || /\/qa\//.test(pth);
  } catch (e) {}
  if (isQA) {
    window.__nxQA = 1;
    try { window['ga-disable-G-RQG9XZQW8C'] = true; } catch (e) {}
    return;
  }

  function send(name, params) {
    params = params || {};
    try { if (window.gtag) window.gtag('event', name, params); } catch (e) {}
    try { if (window.clarity) window.clarity('event', name); } catch (e) {}
  }

  function once(key) {
    var seen = window.__nxOnce || (window.__nxOnce = {});
    if (seen[key]) return false;
    seen[key] = 1;
    return true;
  }

  function pageLang() {
    var b = document.body;
    if (b && b.getAttribute && b.getAttribute('data-lang')) return b.getAttribute('data-lang');
    return (document.documentElement.getAttribute('lang') || '').slice(0, 2);
  }

  function sectionOf(el) {
    var node = el;
    while (node && node !== document.body) {
      if (node.id && node.tagName !== 'A' && node.tagName !== 'BUTTON') return node.id;
      node = node.parentNode;
    }
    return '';
  }

  function label(a) {
    var t = (a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim();
    return t.slice(0, 48);
  }

  function utmContent(href) {
    var m = /[?&]utm_content=([^&]+)/.exec(href);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function kindOf(a, href) {
    var host = '';
    try { host = a.hostname || ''; } catch (e) {}
    if (/gumroad\.com/.test(host + href)) {
      if (/business-kit/.test(href)) return 'buy_kit';
      if (/jvtjwl/.test(href)) return 'buy_pro';
      if (/quote-lite/.test(href)) return 'buy_lite';
      return 'buy_gumroad';
    }
    if (/kmong\.com/.test(host + href)) return 'kmong';
    if (/soomgo\.com/.test(host + href)) return 'soomgo';
    if (/form|forms\.gle|docs\.google/.test(host + href)) return 'b2b_form';
    if (/^mailto:/i.test(href)) return 'email';
    if (/\/b2b\/?($|[?#])/.test(href)) return 'b2b';
    if (/\/settle\/?($|[?#])/.test(href)) return 'settle';
    if (/kit-preview/.test(href)) return 'kit_preview';
    if (/kit-(ko|en)/.test(href)) return 'kit_unlock';
    if (/lite-(ko|en)/.test(href)) return 'lite_start';
    return '';
  }

  // ── CTA 클릭 ────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var a = t.closest('a[href]');
    if (a) {
      var href = a.getAttribute('href') || '';
      var kind = kindOf(a, href);
      if (kind) {
        var p = {
          cta_kind: kind,
          cta_section: sectionOf(a),
          cta_label: label(a),
          page_lang: pageLang()
        };
        var v = utmContent(href);
        if (v) p.cta_variant = v;
        send('cta_click', p);
      }
    }

    var langBtn = t.closest('#langBtn,[data-lang-set],[data-set-lang]');
    if (langBtn) {
      var from = pageLang();
      setTimeout(function () { send('lang_switch', { from: from, to: pageLang() }); }, 60);
    }

    var printBtn = t.closest('#btnPrint,#btnPrint2');
    if (printBtn) send('print_click', { which: printBtn.id, page_lang: pageLang() });
  }, true);

  // ── 계산 위젯(슬라이더) 조작 ───────────────────────────────
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'hcCost' || t.id === 'hcPrice') {
      if (once('w_' + t.id)) send('widget_interact', { widget: t.id, page_lang: pageLang() });
      return;
    }
    if (t.closest && t.closest('#itemRows')) {
      if (once('first_item')) {
        var f = t.id || t.name || t.placeholder || t.getAttribute('aria-label') || '';
        send('first_item_input', { field: String(f).slice(0, 40), page_lang: pageLang() });
      }
    }
  }, true);

  // ── 상세 아코디언(6행) 펼침 ─────────────────────────────────
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.classList || !d.classList.contains('hx-row')) return;
    send('accordion_toggle', { row: d.id || '', state: d.open ? 'open' : 'close', page_lang: pageLang() });
  }, true);
})();
