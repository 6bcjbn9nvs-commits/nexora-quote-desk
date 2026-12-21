/* Nexora Labs — 이용 흐름 계측 (GA4 + Microsoft Clarity)
   목적: 방문자가 어느 화면·어느 버튼에서 멈추고 이탈하는지 실측.
   원칙: 입력한 값(금액·상호·이름·이메일)은 전혀 읽지 않고 전송하지 않는다. 이벤트 이름·위치만 보낸다.
   계산기 퍼널(/lite-en/, /lite-ko/): calc_start → calc_complete → estimate_print_click / purchase_click */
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
          
          page_lang: pageLang()
        };
        var v = utmContent(href);
        if (v) p.cta_variant = v;
        var conv = a.getAttribute('data-nexora-event') || (kind.indexOf('buy_') === 0 || kind === 'kmong' ? 'purchase_click' : kind === 'soomgo' ? 'demo_request_click' : kind === 'b2b_form' ? 'b2b_consult_click' : ''); if (conv) { if (conv !== 'sample_load') send(conv, { page_path: location.pathname, source_page: location.pathname, cta_kind: kind, cta_section: p.cta_section, page_lang: p.page_lang }); } else { send('cta_click', p); }
        /* 유료 Kit/Pro/Lite로 나가는 클릭은 페이지와 상관없이 별도 전환 이벤트로도 남긴다.
           (예전에는 계산기 페이지에서만 보내서 /, /kit-*, /b2b/의 구매 클릭이 purchase_click에
            하나도 잡히지 않았다 — 28일 0건의 원인) */
        if (false) { /* purchase_click로 통일 */
          send('purchase_click', {
            product: kind.replace('buy_', ''),
            cta_section: p.cta_section,
            cta_variant: p.cta_variant || '',
            page_lang: pageLang(),
            cta_page: calculatorPage() ? 'calculator' : 'marketing'
          });
        }
      }
    }

    var langBtn = t.closest('#langBtn,[data-lang-set],[data-set-lang]');
    if (langBtn) {
      var from = pageLang();
      setTimeout(function () { send('lang_switch', { from: from, to: pageLang() }); }, 60);
    }

    var printBtn = t.closest('#btnPrint,#btnPrint2');
    if (printBtn) send('print_click', { which: printBtn.id, page_lang: pageLang() });

    // ── 견적 계산기 전환 이벤트 (lite-en / lite-ko) ──
    if (!calculatorPage()) return;

    var demo = t.closest('#btnDemoTop,#btnDemoFill');
    if (demo) { if (once('sample_load')) send('sample_load', { page_path: location.pathname, source_page: location.pathname, page_lang: pageLang() }); startEstimate('demo'); return; }
    var sample = t.closest('#btnSample,#btnSampleAgain');
    if (sample) { if (once('sample_load')) send('sample_load', { page_path: location.pathname, source_page: location.pathname, page_lang: pageLang() }); startEstimate('sample'); return; }
    var basic = t.closest('#btnBasic');
    if (basic) { startEstimate('basic_items'); return; }

    // 인쇄/PDF: #abPrint가 #btnPrint.click()을 부르므로 0.9초 내 중복은 1건으로 센다
    var pbtn = t.closest('#btnPrint,#btnPrint2,#abPrint');
    if (pbtn) {
      var now = Date.now();
      if (!(window.__nxPrintAt && now - window.__nxPrintAt < 900)) {
        window.__nxPrintAt = now;
        send('estimate_print_click', { which: pbtn.id, page_lang: pageLang() });
      }
    }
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
        var f = t.id || t.name || '';
        send('first_item_input', { field: String(f).slice(0, 40), page_lang: pageLang() });
      }
      startEstimate('item_input');
      return;
    }
    if (t.id === 'marginRate' || t.id === 'marginSlider' || t.id === 'e_margin') {
      startEstimate('margin');
    }
  }, true);

  // 셀렉트(품목 구분 등) 변경도 '첫 입력'으로 본다
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#itemRows')) startEstimate('item_change');
  }, true);

  // ── 견적 계산기: 시작·완료 ─────────────────────────────────
  function calculatorPage() {
    if (window.__nxCalcPage !== undefined) return window.__nxCalcPage;
    window.__nxCalcPage = !!document.getElementById('itemRows');
    return window.__nxCalcPage;
  }

  // 결과에 0이 아닌 숫자가 찍혔는지만 본다(입력값 자체는 읽지 않는다)
  function hasResult(el) {
    if (!el) return false;
    return /[1-9]/.test((el.textContent || '').replace(/[^0-9]/g, ''));
  }

  if (/\/lite(-ko|-en)?\//.test(location.pathname) && once('lite_view')) { send('lite_view', { page_path: location.pathname, source_page: location.pathname, page_lang: pageLang() }); } function startEstimate(source) {
    if (!calculatorPage()) return;
    if (!once('calc_start')) return;
    send('calc_start', { source: source, page_lang: pageLang() });
    watchComplete();
  }

  // 계산 결과(합계)가 처음으로 0이 아니게 되는 순간 1회만 calc_complete
  function watchComplete() {
    if (window.__nxCompleteArmed) return;
    window.__nxCompleteArmed = 1;
    var el = document.getElementById('s_total') || document.getElementById('kpi_total');
    if (!el) return;
    var fired = false;
    function check() {
      if (fired || !hasResult(el)) return;
      fired = true;
      var rows = document.querySelectorAll("#itemRows tr").length;
      send('calc_complete', { page_lang: pageLang(), rows: rows });
      if (mo && mo.disconnect) mo.disconnect();
    }
    var mo = null;
    if (window.MutationObserver) {
      mo = new MutationObserver(check);
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    }
    check();
  }

  // ── 상세 아코디언(6행) 펼침 ─────────────────────────────────
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.classList || !d.classList.contains('hx-row')) return;
    send('accordion_toggle', { row: d.id || '', state: d.open ? 'open' : 'close', page_lang: pageLang() });
  }, true);
})();

