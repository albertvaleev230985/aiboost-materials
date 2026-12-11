/* Живое голосование для сценической деки «Умнее нейросети» (мастер-класс Альберта Валеева, 12.12.2026; основа УУНИТ 01.12).
 * Подключение: <script src="assets/vote-deck.js" defer></script> и <script id="vote-config" type="application/json">…</script>.
 * Ведущий: ?host=<host_key> (пишет catalog и state). Без него только показывает результаты.
 * Тестовый корень: ?root=uunit-test. База: Firebase RTDB, только REST.
 */
(function () {
  'use strict';
  var C = { ink: '#121516', paper: '#f3efe7', acc: '#e07461', sage: '#b7c3b4' }, A0 = '#e07461';
  var POLL = 1500, ROTATE = 8000, TIMEOUT = 5000, FRESH = 3 * 3600 * 1000;
  var CFG, DB, ROOT, Q, HOST = false, cur = null, gen = 0, timer = null;

  function start() {
    try { init(); } catch (e) { warn(e); }
  }

  function warn(e) { try { console.warn('[vote-deck]', e); } catch (x) {} }

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function init() {
    var cfgEl = document.getElementById('vote-config');
    if (!cfgEl) return;
    CFG = JSON.parse(cfgEl.textContent || '{}');
    DB = String(CFG.db || '').replace(/\/+$/, '');
    if (!DB) return;
    var r = param('root');
    ROOT = r && /^umnee[a-z0-9-]*$/.test(r) ? r : (CFG.root || 'umnee');
    Q = CFG.questions || {};
    HOST = !!(CFG.host_key && param('host') === String(CFG.host_key));
    css();
    var all = document.querySelectorAll('.live');
    for (var i = 0; i < all.length; i++) {
      if (all[i].closest && all[i].closest('#grid')) continue;
      try { build(all[i]); } catch (e) { warn(e); }
    }
    window.addEventListener('deck:slide', function (e) { try { onSlide(e.detail && e.detail.el); } catch (x) { warn(x); } });
    window.addEventListener('deck:step', function (e) { try { onStep(e.detail && e.detail.el); } catch (x) { warn(x); } });
    if (HOST) putCatalog();
    var first = null;
    try {
      if (window.__deck && typeof window.__deck.cur === 'number') {
        var ss = document.querySelectorAll('#stage > .slide');
        first = ss[window.__deck.cur] || null;
      }
    } catch (e) {}
    if (!first) {
      var ons = document.querySelectorAll('.slide.on');
      for (var j = 0; j < ons.length; j++) if (!(ons[j].closest && ons[j].closest('#grid'))) { first = ons[j]; break; }
    }
    if (first) onSlide(first);
    window.__vote = { root: ROOT, host: HOST, refresh: function () { if (cur) tick(gen); } };
  }

  /* ---------- сеть ---------- */
  function req(method, path, body, cb) {
    var x = new XMLHttpRequest(), done = false;
    var url = DB + '/' + ROOT + (path ? '/' + path : '') + '.json';
    if (method === 'GET') x.open('GET', url, true);
    else { x.open('POST', url + '?x-http-method-override=' + method + '&print=silent', true); }
    var t = setTimeout(function () { fin(false); try { x.abort(); } catch (e) {} }, TIMEOUT);
    function fin(ok, d) { if (done) return; done = true; clearTimeout(t); try { cb(ok, d); } catch (e) { warn(e); } }
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      if (x.status >= 200 && x.status < 300) {
        if (method !== 'GET') return fin(true, null);
        var d; try { d = JSON.parse(x.responseText); } catch (e) { return fin(false); }
        fin(true, d);
      } else fin(false);
    };
    x.onerror = function () { fin(false); };
    try { x.send(body === undefined ? null : JSON.stringify(body)); } catch (e) { fin(false); }
  }
  var wv = {};
  function put(path, body, tries) {
    var v = wv[path] = (wv[path] || 0) + 1;
    (function go(n) {
      req('PUT', path, body, function (ok) {
        if (!ok && n > 1 && wv[path] === v) setTimeout(function () { if (wv[path] === v) go(n - 1); }, 1500);
      });
    })(tries || 4);
  }
  var TS = { '.sv': 'timestamp' };
  function pub(qid) {
    var q = Q[qid] || {}, o = { kind: q.kind, title: q.title || '' };
    if (q.options) o.options = q.options;
    if (q.items) o.items = q.items;
    if (q.bins) o.bins = q.bins;
    return o;
  }
  function putCatalog() {
    var cat = {}, n = 0;
    for (var k in Q) if (Q.hasOwnProperty(k)) { var o = pub(k); o.n = n++; cat[k] = o; }
    put('catalog', cat);
  }

  /* ---------- слайды ---------- */
  function onSlide(el) {
    if (!el) return;
    cur = el; gen++;
    clearTimeout(timer);
    if (HOST) {
      var qid = el.getAttribute('data-vote');
      if (qid && Q[qid]) { var s = pub(qid); s.q = qid; s.ts = TS; put('state', s); el.__closed = false; }
      else if (el.hasAttribute('data-vote-close')) put('state', { q: null, ts: TS });
    }
    if (widgets(el).length) tick(gen);
  }
  function onStep(el) {
    if (!el) return;
    if (el !== cur) { onSlide(el); return; }
    var ws = widgets(el);
    for (var i = 0; i < ws.length; i++) if (ws[i].kind === 'bars') safe(ws[i], ws[i].last);
    if (HOST) syncClosed(el);
  }
  /* Показали верный ответ: вопрос на телефонах закрывается, ответ уже не поменять. Шаг назад открывает снова. */
  function syncClosed(el) {
    var qid = el.getAttribute('data-vote'), q = qid && Q[qid];
    if (!q || !q.correct) return;
    var lv = el.querySelector('.live[data-reveal]'); if (!lv) return;
    var st = el.querySelector('[data-step="' + lv.getAttribute('data-reveal') + '"]');
    var closed = !!(st && /(^|\s)shown(\s|$)/.test(st.className));
    if (el.__closed === closed) return;
    el.__closed = closed;
    var s = pub(qid); s.q = qid; s.ts = TS; if (closed) s.closed = 1;
    put('state', s);
  }
  function widgets(el) {
    var out = [], ls = el.querySelectorAll('.live');
    for (var i = 0; i < ls.length; i++) if (ls[i].__vt) out.push(ls[i].__vt);
    return out;
  }

  /* ---------- опрос ---------- */
  function tick(g) {
    if (g !== gen || !cur) return;
    var ws = widgets(cur);
    if (!ws.length) return;
    var need = {}, dev = false, all = false;
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i];
      if (w.kind === 'count') dev = true;
      else if (w.kind === 'board') { dev = true; all = true; }
      else for (var j = 0; j < w.qids.length; j++) need[w.qids[j]] = 1;
    }
    var res = {}, fail = {}, left = 0;
    function one(key, path) {
      left++;
      req('GET', path, undefined, function (ok, d) {
        if (ok) res[key] = d || {}; else fail[key] = 1;
        if (--left === 0) done();
      });
    }
    if (all) one('*', 'answers');
    else for (var q in need) if (need.hasOwnProperty(q)) one('a:' + q, 'answers/' + q);
    if (dev) one('dev', 'devices');
    function done() {
      if (g !== gen) return;
      var ws2 = widgets(cur);
      for (var i = 0; i < ws2.length; i++) {
        var w = ws2[i], d = { a: {} }, bad = false;
        if (w.kind === 'count' || w.kind === 'board') { if (fail.dev) bad = true; else d.dev = res.dev; }
        if (w.kind === 'board') { if (fail['*']) bad = true; else d.all = res['*']; }
        for (var j = 0; j < w.qids.length; j++) {
          var qq = w.qids[j];
          if (res['*']) d.a[qq] = res['*'][qq] || {};
          else if (fail['*'] || fail['a:' + qq]) bad = true;
          else d.a[qq] = res['a:' + qq] || {};
        }
        if (bad) { w.fails++; offline(w, true); }
        else { w.fails = 0; offline(w, false); w.last = d; safe(w, d); }
      }
      timer = setTimeout(function () { tick(g); }, POLL);
    }
  }
  function safe(w, d) { if (!d) return; try { w.draw(d); } catch (e) { warn(e); } }
  function offline(w, on) {
    var show = on && (w.fails >= 2 || !w.last);
    w.root.className = w.root.className.replace(/\s*vt-isoff|\s*vt-off0/g, '') + (show ? ' vt-isoff' + (w.last ? '' : ' vt-off0') : '');
  }

  /* ---------- утилиты ---------- */
  function E(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function plural(n, a, b, c) { var m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); }
  function nAns(n) { return n + ' ' + plural(n, 'ответ', 'ответа', 'ответов'); }
  function nVotes(n) { return n + ' ' + plural(n, 'голос', 'голоса', 'голосов'); }
  function vals(o) { var r = []; if (o) for (var k in o) if (o.hasOwnProperty(k) && o[k]) r.push({ k: k, v: o[k] }); return r; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function size(w) { var r = w.el; return { w: r.clientWidth || 1600, h: r.clientHeight || 700 }; }
  var BAD = [
    /х[уy][йеёяию]/, /п[иеё]зд/, /(^|[^а-яё])(за|вы|до|на|от|отъ|по|про|разъ|раз|у|съ|въ|об|объ|при)?[её]б(а|е|ё|и|л|н|о|у|ы|ш)/,
    /(^|[^а-яё])бля/, /муд[аои][кл]/, /залуп/, /п[иеё]д[оае]р/, /шлюх/, /гандон/, /(^|[^а-яё])сук(а|и|у|е|ой)?([^а-яё]|$)/,
    /(^|[^а-яё])говн/, /дерьм/, /(^|[^а-яё])жоп/, /(^|[^а-яё])х[еэ]р(ня|ов|ну|а|ом)?([^а-яё]|$)/, /(^|[^а-яё])дроч/, /(^|[^а-яё])срал/, /(^|[^а-яё])сран/,
    /fuck/, /shit/, /bitch/, /cunt/, /(^|[^a-z])dick/
  ];
  function rude(s) { s = String(s || '').toLowerCase().replace(/ё/g, 'е'); for (var i = 0; i < BAD.length; i++) if (BAD[i].test(s)) return true; return false; }
  var EDGE;
  try { EDGE = new RegExp('^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$', 'gu'); } catch (e) { EDGE = /^[^0-9a-zа-яё]+|[^0-9a-zа-яё]+$/g; }
  function normWord(s) {
    s = String(s || '').toLowerCase().replace(/\s+/g, ' ').replace(EDGE, '');
    return s.slice(0, 24);
  }

  /* ---------- виджеты ---------- */
  function build(el) {
    var kind = el.getAttribute('data-view') || 'bars';
    var qids = String(el.getAttribute('data-q') || '').split(',').map(function (s) { return s.replace(/^\s+|\s+$/g, ''); }).filter(Boolean);
    if (kind === 'count' || kind === 'board') qids = [];
    if (kind === 'board') for (var k in Q) if (Q.hasOwnProperty(k) && Q[k].correct && Q[k].correct.length) qids.push(k);
    el.innerHTML = '';
    var root = E('div', 'vt vt-k-' + kind);
    var w = { el: el, root: root, kind: kind, qids: qids, fails: 0, last: null };
    var head = E('div', 'vt-head'); var left = E('div', 'vt-hl'); var n = E('div', 'vt-n', kind === 'count' ? '' : nAns(0));
    head.appendChild(left); head.appendChild(n);
    w.head = head; w.hl = left; w.n = n;
    var body = E('div', 'vt-body'); w.body = body;
    var off = E('div', 'vt-off', 'нет связи, голосуем руками');
    var hasHead = kind !== 'count' && kind !== 'cloud-compare';
    if (hasHead) { head.insertBefore(off, n); root.appendChild(head); }
    root.appendChild(body);
    if (!hasHead) { off.className += ' vt-offabs'; root.appendChild(off); }
    el.appendChild(root);
    el.__vt = w;
    var B = { bars: bars, cloud: cloud, 'cloud-compare': compare, matrix: matrix, count: count, texts: texts, board: board }[kind] || bars;
    B(w);
    return w;
  }

  /* bars */
  function bars(w) {
    var q = Q[w.qids[0]] || {}, opts = q.options || [];
    w.rows = [];
    for (var i = 0; i < opts.length; i++) {
      var r = E('div', 'vt-row'), lt = E('div', 'vt-let', String.fromCharCode(65 + i));
      var mid = E('div', 'vt-mid'), opt = E('div', 'vt-opt', String(opts[i])), tr = E('div', 'vt-track'), fill = E('div', 'vt-fill');
      tr.appendChild(fill); mid.appendChild(opt); mid.appendChild(tr);
      var num = E('div', 'vt-num'), pct = E('div', 'vt-pct', '0%'), cnt = E('div', 'vt-cnt', nVotes(0));
      num.appendChild(pct); num.appendChild(cnt);
      r.appendChild(lt); r.appendChild(mid); r.appendChild(num);
      w.body.appendChild(r);
      w.rows.push({ r: r, fill: fill, pct: pct, cnt: cnt });
    }
    var sz = size(w), rh = (sz.h - 56) / Math.max(opts.length, 1);
    w.root.style.setProperty('--pf', clamp(rh * 0.42, 40, 84) + 'px');
    w.root.style.setProperty('--of', clamp(rh * 0.25, 24, 40) + 'px');
    w.root.style.setProperty('--th', clamp(rh * 0.2, 14, 30) + 'px');
    w.draw = function (d) {
      var ans = vals(d.a[w.qids[0]]), c = [], tot = 0, i;
      for (i = 0; i < opts.length; i++) c.push(0);
      for (i = 0; i < ans.length; i++) { var a = ans[i].v.a; if (typeof a === 'number' && a >= 0 && a < opts.length) { c[a]++; tot++; } }
      var mx = 0; for (i = 0; i < c.length; i++) mx = Math.max(mx, c[i]);
      var rk = w.el.getAttribute('data-reveal'), revealed = false;
      if (rk !== null && q.correct) {
        var stepEl = cur && cur.querySelector('[data-step="' + rk + '"]');
        revealed = !!(stepEl && /(^|\s)shown(\s|$)/.test(stepEl.className));
      }
      var plain = !q.correct;
      w.root.className = w.root.className.replace(/\s*vt-rev/g, '') + (revealed ? ' vt-rev' : '');
      for (i = 0; i < w.rows.length; i++) {
        var p = tot ? Math.round(c[i] * 100 / tot) : 0, R = w.rows[i];
        R.fill.style.width = (tot ? c[i] * 100 / tot : 0) + '%';
        R.pct.textContent = p + '%';
        R.cnt.textContent = nVotes(c[i]);
        var ok = revealed && q.correct.indexOf(i) >= 0, lead = plain && tot > 0 && c[i] === mx;
        R.r.className = 'vt-row' + (ok ? ' vt-ok' : '') + (lead ? ' vt-lead' : '');
      }
      w.n.textContent = nAns(tot);
    };
  }

  /* cloud */
  function words(obj) {
    var m = {}, list = vals(obj), tot = 0;
    for (var i = 0; i < list.length; i++) {
      var v = list[i].v.a; if (typeof v !== 'string') continue;
      var wd = normWord(v); if (!wd) continue;
      tot++;
      if (rude(wd)) continue;
      var key = wd.replace(/ё/g, 'е');
      var e = m[key] || (m[key] = { key: key, n: 0, forms: {}, t: Infinity });
      e.n++; e.forms[wd] = (e.forms[wd] || 0) + 1;
      var t = +list[i].v.t || 0; if (t < e.t) e.t = t;
    }
    var arr = [];
    for (var k in m) if (m.hasOwnProperty(k)) {
      var best = null, bn = -1; for (var f in m[k].forms) if (m[k].forms[f] > bn) { bn = m[k].forms[f]; best = f; }
      m[k].text = best; arr.push(m[k]);
    }
    arr.sort(function (a, b) { return b.n - a.n || a.t - b.t || (a.key < b.key ? -1 : 1); });
    return { list: arr.slice(0, 30), total: tot };
  }
  function cloudInto(box, ws, sz) {
    var sig = ws.list.map(function (x) { return x.text + ':' + x.n; }).join('|');
    if (box.__sig === sig) return;
    box.__sig = sig;
    box.innerHTML = '';
    if (!ws.list.length) { box.appendChild(E('div', 'vt-empty', 'Ждём слова')); return; }
    var mx = ws.list[0].n, mn = ws.list[ws.list.length - 1].n;
    var big = clamp(Math.min(sz.h * 0.24, sz.w * 0.11), 48, 150), small = clamp(big * 0.3, 26, 44);
    // самые частые в середину
    var order = [];
    for (var i = 0; i < ws.list.length; i++) { if (i % 2) order.push(ws.list[i]); else order.unshift(ws.list[i]); }
    var spans = [];
    for (i = 0; i < order.length; i++) {
      var x = order[i], rank = ws.list.indexOf(x);
      var k = mx === mn ? 0.45 : Math.sqrt((x.n - mn) / (mx - mn));
      var s = E('span', 'vt-w' + (rank < 3 && x.n >= 2 ? ' vt-top' : ''), x.text);
      s.__fs = small + (big - small) * k;
      s.style.fontSize = s.__fs + 'px';
      s.style.opacity = rank < 3 ? 1 : (0.62 + 0.38 * k).toFixed(2);
      s.title = x.n; s.__rank = rank;
      box.appendChild(s); spans.push(s);
    }
    // подгонка: уменьшаем всё, но не мельче 24 px; если всё равно не влезает, убираем самые редкие слова
    function over() { return box.scrollHeight > box.clientHeight + 2 || box.scrollWidth > box.clientWidth + 2; }
    var f = 1;
    for (var it = 0; it < 14 && over(); it++) {
      f *= 0.9;
      for (i = 0; i < spans.length; i++) spans[i].style.fontSize = Math.max(24, spans[i].__fs * f) + 'px';
    }
    var byRank = spans.slice().sort(function (a, b) { return a.__rank - b.__rank; });
    while (over() && byRank.length > 3) { var last = byRank.pop(); box.removeChild(last); }
  }
  function cloud(w) {
    var box = E('div', 'vt-cloud'); w.body.appendChild(box);
    w.draw = function (d) {
      var ws = words(d.a[w.qids[0]]);
      w.n.textContent = nAns(ws.total);
      cloudInto(box, ws, size(w));
    };
  }
  function compare(w) {
    var labels = String(w.el.getAttribute('data-labels') || 'Было|Стало').split('|');
    w.parts = [];
    w.body.className += ' vt-two';
    for (var i = 0; i < 2; i++) {
      var col = E('div', 'vt-col'), h = E('div', 'vt-head'), l = E('div', 'vt-hl vt-lab', labels[i] || ''), n = E('div', 'vt-n', nAns(0));
      h.appendChild(l); h.appendChild(n);
      var box = E('div', 'vt-cloud');
      col.appendChild(h); col.appendChild(box); w.body.appendChild(col);
      w.parts.push({ n: n, box: box });
    }
    w.draw = function (d) {
      var sz = size(w); sz.w = sz.w / 2 - 40;
      for (var i = 0; i < 2; i++) {
        var ws = words(d.a[w.qids[i]]);
        w.parts[i].n.textContent = nAns(ws.total);
        cloudInto(w.parts[i].box, ws, sz);
      }
    };
  }

  /* matrix */
  function matrix(w) {
    var q = Q[w.qids[0]] || {}, items = q.items || [], bins = q.bins || [];
    var leg = E('div', 'vt-leg');
    for (var b = 0; b < bins.length; b++) { var li = E('span', 'vt-li'); li.appendChild(E('i', 'vt-b' + b)); li.appendChild(document.createTextNode(bins[b])); leg.appendChild(li); }
    w.hl.appendChild(leg);
    w.rows = [];
    var sz = size(w), rh = (sz.h - 70) / Math.max(items.length, 1);
    w.root.style.setProperty('--mf', clamp(rh * 0.36, 24, 36) + 'px');
    w.root.style.setProperty('--mh', clamp(rh * 0.62, 34, 64) + 'px');
    for (var i = 0; i < items.length; i++) {
      var r = E('div', 'vt-mrow'), nm = E('div', 'vt-mname', String(items[i])), bar = E('div', 'vt-mbar'), segs = [];
      for (b = 0; b < bins.length; b++) { var sg = E('div', 'vt-seg vt-b' + b), sp = E('span', '', ''); sg.appendChild(sp); bar.appendChild(sg); segs.push({ el: sg, sp: sp }); }
      r.appendChild(nm); r.appendChild(bar); w.body.appendChild(r);
      w.rows.push(segs);
    }
    w.draw = function (d) {
      var ans = vals(d.a[w.qids[0]]), people = 0, i, b;
      var c = []; for (i = 0; i < items.length; i++) { c.push([]); for (b = 0; b < bins.length; b++) c[i].push(0); }
      for (var j = 0; j < ans.length; j++) {
        var a = ans[j].v.a, any = false;
        if (!a || typeof a.length !== 'number') continue;
        for (i = 0; i < items.length; i++) { var v = a[i]; if (typeof v === 'number' && v >= 0 && v < bins.length) { c[i][v]++; any = true; } }
        if (any) people++;
      }
      for (i = 0; i < items.length; i++) {
        var t = 0; for (b = 0; b < bins.length; b++) t += c[i][b];
        for (b = 0; b < bins.length; b++) {
          var p = t ? c[i][b] * 100 / t : 0, S = w.rows[i][b];
          S.el.style.width = p + '%';
          S.sp.textContent = p >= 8 ? Math.round(p) + '%' : '';
        }
      }
      w.n.textContent = nAns(people);
    };
  }

  /* count */
  function count(w) {
    var big = E('div', 'vt-big', '0'), cap = E('div', 'vt-cap', 'подключились');
    w.body.appendChild(big); w.body.appendChild(cap);
    var sz = size(w);
    w.root.style.setProperty('--bf', clamp(Math.min(sz.h * 0.62, sz.w * 0.36), 80, 420) + 'px');
    w.draw = function (d) {
      var list = vals(d.dev), now = Date.now(), n = 0;
      for (var i = 0; i < list.length; i++) { var t = +list[i].v.ts || 0; if (now - t < FRESH) n++; }
      big.textContent = String(n);
    };
  }

  /* texts */
  function texts(w) {
    var grid = E('div', 'vt-cards'); w.body.appendChild(grid);
    w.seen = {}; w.shown = []; w.at = 0; w.cnt = -1;
    var sz = size(w), cols = sz.w < 1100 ? 2 : 3;
    w.root.style.setProperty('--cols', cols);
    function list(d) {
      var out = [], all = vals(d.a[w.qids[0]]);
      for (var i = 0; i < all.length; i++) {
        var v = all[i].v.a; if (typeof v !== 'string') continue;
        v = v.replace(/\s+/g, ' ').replace(/^ | $/g, ''); if (!v) continue;
        out.push({ k: all[i].k + ':' + v, s: v, t: +all[i].v.t || 0, bad: rude(v) });
      }
      return out;
    }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function pick(L) {
      var ok = L.filter(function (x) { return !x.bad; });
      var un = ok.filter(function (x) { return !w.seen[x.k]; }).sort(function (a, b) { return a.t - b.t; });
      if (!un.length && ok.length) { w.seen = {}; un = shuffle(ok.slice()); } /* всё показано: новый круг */
      var out = un.slice(0, 6);
      if (out.length < 6) out = out.concat(shuffle(ok.filter(function (x) { return out.indexOf(x) < 0; })).slice(0, 6 - out.length));
      for (var k = 0; k < out.length; k++) w.seen[out[k].k] = 1;
      return out;
    }
    function paint(items) {
      w.shown = items; w.at = Date.now();
      grid.innerHTML = '';
      if (!items.length) { grid.appendChild(E('div', 'vt-empty', 'Ждём ответы')); return; }
      var rowsN = Math.ceil(Math.min(items.length, 6) / cols) || 1;
      var ch = (size(w).h - 70) / Math.max(rowsN, 2);
      for (var i = 0; i < items.length; i++) {
        var c = E('div', 'vt-card'), len = items[i].s.length;
        var fs = clamp(ch / (len > 160 ? 11 : len > 90 ? 8.5 : len > 45 ? 6.5 : 5), 24, 40);
        c.style.fontSize = fs + 'px';
        c.appendChild(E('div', 'vt-ct', items[i].s));
        grid.appendChild(c);
      }
    }
    w.draw = function (d) {
      var L = list(d);
      w.n.textContent = nAns(L.length);
      w.L = L;
      var stale = Date.now() - w.at >= ROTATE;
      var grow = w.shown.length < 6 && L.filter(function (x) { return !x.bad; }).length > w.shown.length;
      var gone = w.shown.some(function (x) { return !L.some(function (y) { return y.k === x.k; }); });
      if (stale || grow || gone || w.cnt < 0) paint(pick(L));
      w.cnt = L.length;
    };
    w.el.addEventListener('click', function (e) {
      e.stopPropagation();
      if (w.L) paint(pick(w.L));
    });
  }

  /* board: доля верных ответов команды. Команда берётся из самого ответа (кто за какую команду отвечал тогда).
     Число телефонов на место не влияет. Вопросы с tie:true идут только на разрыв ничьей. */
  function board(w) {
    var ban = E('div', 'vt-tie'); ban.hidden = true; w.body.appendChild(ban);
    var tbl = E('div', 'vt-board'); w.body.appendChild(tbl);
    w.draw = function (d) {
      var rowOf = {}, devs = d.dev || {}, all = d.all || {}, stat = {}, cnt = {}, people = 0, i;
      for (var dv in devs) if (devs.hasOwnProperty(dv) && devs[dv]) {
        var rw = +devs[dv].row || 0; rowOf[dv] = rw;
        if (rw >= 1 && rw <= 4) { cnt[rw] = (cnt[rw] || 0) + 1; people++; }
      }
      function S(r) { return stat[r] || (stat[r] = { row: r, ok: 0, n: 0, tok: 0, tn: 0 }); }
      for (i = 0; i < w.qids.length; i++) {
        var qid = w.qids[i], cor = Q[qid].correct, tie = !!Q[qid].tie, A = all[qid] || {};
        for (var k in A) if (A.hasOwnProperty(k) && A[k] && typeof A[k].a === 'number') {
          var r = +A[k].row || rowOf[k] || 0;
          if (!(r >= 1 && r <= 4)) continue;
          var s = S(r), good = cor.indexOf(A[k].a) >= 0 ? 1 : 0;
          if (tie) { s.tn++; s.tok += good; } else { s.n++; s.ok += good; }
        }
      }
      var arr = [];
      for (var rr in stat) if (stat.hasOwnProperty(rr) && stat[rr].n) {
        var x0 = stat[rr]; x0.p = x0.ok * 100 / x0.n; x0.pr = Math.round(x0.p); x0.tp = x0.tn ? x0.tok / x0.tn : -1; x0.dev = cnt[rr] || 0; arr.push(x0);
      }
      arr.sort(function (a, b) { return b.pr - a.pr || b.tp - a.tp || a.row - b.row; });
      var tied = arr.length > 1 && arr[0].pr === arr[1].pr && arr[0].tp === arr[1].tp;
      var lead = arr.length ? 1 : 0;
      if (tied) { lead = 1; while (lead < arr.length && arr[lead].pr === arr[0].pr && arr[lead].tp === arr[0].tp) lead++; }
      w.n.textContent = people + ' ' + plural(people, 'участник', 'участника', 'участников');
      var sig = (tied ? 'T' + lead : '') + arr.map(function (x) { return x.row + ':' + x.pr + ':' + x.dev + ':' + x.tn; }).join('|');
      if (tbl.__sig === sig) return;
      tbl.__sig = sig;
      tbl.innerHTML = '';
      ban.hidden = !tied;
      if (tied) ban.textContent = 'Ничья за первое место! Дополнительный вопрос';
      if (!arr.length) { tbl.appendChild(E('div', 'vt-empty', 'Ждём ответы команд')); return; }
      var sz = size(w), rh = (sz.h - (tied ? 140 : 60)) / Math.max(arr.length, 5);
      w.root.style.setProperty('--bh', clamp(rh, 64, 130) + 'px');
      w.root.style.setProperty('--bfz', clamp(rh * 0.4, 28, 56) + 'px');
      for (i = 0; i < arr.length; i++) {
        var x = arr[i], line = E('div', 'vt-brow' + (i < lead ? ' vt-lead' : ''));
        var lab = E('div', 'vt-blab'); var TM = (CFG.teams || [])[x.row] || { n: 'Команда ' + x.row, c: A0 }; var bn = E('span', 'vt-bn', TM.n); bn.style.setProperty('--tc', TM.c); lab.appendChild(bn); line.style.setProperty('--tc', TM.c); lab.appendChild(E('span', 'vt-bd', x.dev + ' ' + plural(x.dev, 'телефон', 'телефона', 'телефонов')));
        var tr = E('div', 'vt-track'), fill = E('div', 'vt-fill'); fill.style.width = x.p + '%'; tr.appendChild(fill);
        line.appendChild(lab); line.appendChild(tr); line.appendChild(E('div', 'vt-bp', x.pr + '%'));
        tbl.appendChild(line);
      }
    };
  }

  /* ---------- стили ---------- */
  function css() {
    if (document.getElementById('vote-deck-css')) return;
    var s = document.createElement('style'); s.id = 'vote-deck-css';
    var P = C.paper, I = C.ink, A = C.acc, G = C.sage;
    s.textContent = [
      '.vt{position:relative;width:100%;height:100%;display:flex;flex-direction:column;color:' + P + ';font-family:var(--font,-apple-system,"Segoe UI",system-ui,sans-serif);--tr:rgba(243,239,231,.13);--fi:rgba(243,239,231,.84);--mu:rgba(243,239,231,.62);--tx:' + P + '}',
      '.light .vt{color:' + I + ';--tr:rgba(18,21,22,.1);--fi:rgba(18,21,22,.82);--mu:rgba(18,21,22,.58);--tx:' + I + '}',
      '.vt *{box-sizing:border-box}',
      '.vt-head{flex:none;display:flex;align-items:flex-end;justify-content:space-between;min-height:44px;margin-bottom:14px}',
      '.vt-n,.vt-off,.vt-empty,.vt-lab{font-family:var(--mono,"SF Mono",ui-monospace,Menlo,monospace);font-size:24px;line-height:1.2;color:var(--mu);letter-spacing:.02em}',
      '.vt-n{margin-left:auto;white-space:nowrap}',
      '.vt-body{flex:1 1 auto;min-height:0;position:relative;display:flex;flex-direction:column}',
      '.vt-off{display:none;margin-left:auto;margin-right:28px;font-size:22px;white-space:nowrap}',
      '.vt-isoff .vt-off{display:block}',
      '.vt-isoff .vt-n{margin-left:0}',
      '.vt-offabs{position:absolute;left:0;right:0;bottom:0;margin:0;text-align:center;z-index:2}',
      '.vt-off0 .vt-off{position:absolute;left:0;right:0;top:45%;bottom:auto;margin:0;text-align:center;font-size:26px;z-index:2}',
      '.vt-off0 .vt-body{opacity:.25}',
      '.vt-off0 .vt-n{visibility:hidden}',
      '.vt-empty{margin:auto;font-size:26px}',
      /* bars */
      '.vt-k-bars .vt-body{justify-content:space-around}',
      '.vt-row{display:flex;align-items:center;flex:1 1 0;min-height:0;transition:opacity .5s}',
      '.vt-let{flex:none;width:calc(var(--of) * 1.7);height:calc(var(--of) * 1.7);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:var(--of);background:var(--tr);margin-right:28px;transition:background .5s,color .5s}',
      '.vt-mid{flex:1 1 auto;min-width:0}',
      '.vt-opt{font-size:var(--of);line-height:1.15;font-weight:500;margin-bottom:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.vt-track{position:relative;height:var(--th,22px);border-radius:999px;background:var(--tr);overflow:hidden}',
      '.vt-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:999px;background:var(--fi);transition:width .7s cubic-bezier(.2,.7,.2,1),background .5s}',
      '.vt-num{flex:none;width:calc(var(--pf) * 3.6);text-align:right;margin-left:28px}',
      '.vt-pct{font-size:var(--pf);line-height:1;font-weight:500;letter-spacing:-.03em;transition:color .5s}',
      '.vt-cnt{font-family:var(--mono,ui-monospace,monospace);font-size:24px;color:var(--mu);margin-top:6px;white-space:nowrap}',
      '.vt-lead .vt-fill{background:' + A + '}',
      '.vt-lead .vt-pct{color:' + A + '}',
      '.vt-rev .vt-row{opacity:.32}',
      '.vt-rev .vt-row.vt-ok{opacity:1}',
      '.vt-ok .vt-fill{background:' + A + '}',
      '.vt-ok .vt-pct{color:' + A + '}',
      '.vt-ok .vt-let{background:' + A + ';color:' + I + '}',
      /* cloud */
      '.vt-cloud{flex:1 1 auto;min-height:0;display:flex;flex-wrap:wrap;align-items:center;align-content:center;justify-content:center;overflow:hidden;text-align:center;line-height:1.02}',
      '.vt-w{display:inline-block;margin:.08em .28em;font-weight:500;letter-spacing:-.015em;color:var(--tx);white-space:nowrap}',
      '.vt-w.vt-top{color:' + A + ';font-weight:600}',
      '.vt-two{flex-direction:row}',
      '.vt-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;padding:0 28px}',
      '.vt-col:first-child{padding-left:0;border-right:2px solid var(--tr)}',
      '.vt-col:last-child{padding-right:0}',
      '.vt-lab{color:var(--tx);text-transform:uppercase;letter-spacing:.12em;font-size:26px}',
      /* matrix */
      '.vt-leg{display:flex;flex-wrap:wrap;font-size:24px;line-height:1.2}',
      '.vt-li{display:inline-flex;align-items:center;margin-right:34px;white-space:nowrap}',
      '.vt-li i{display:inline-block;width:22px;height:22px;border-radius:5px;margin-right:12px}',
      '.vt-b0{background:' + A + '}', '.vt-b1{background:' + G + '}', '.vt-b2{background:rgba(243,239,231,.86)}',
      '.light .vt-b2{background:' + I + '}',
      '.vt-k-matrix .vt-body{justify-content:space-around}',
      '.vt-mrow{display:flex;align-items:center;flex:1 1 0;min-height:0}',
      '.vt-mname{flex:0 0 38%;padding-right:32px;font-size:var(--mf);line-height:1.15;font-weight:500}',
      '.vt-mbar{flex:1 1 auto;display:flex;height:var(--mh);border-radius:10px;overflow:hidden;background:var(--tr)}',
      '.vt-seg{height:100%;width:0;display:flex;align-items:center;justify-content:center;overflow:hidden;transition:width .7s cubic-bezier(.2,.7,.2,1);color:' + I + ';font-family:var(--mono,ui-monospace,monospace);font-size:calc(var(--mh) * .44);font-weight:500;white-space:nowrap}',
      '.light .vt-seg.vt-b2{color:' + P + '}',
      '.vt-seg span{padding:0 6px}',
      /* count */
      '.vt-k-count .vt-body{align-items:center;justify-content:center}',
      '.vt-big{font-size:var(--bf);line-height:.9;font-weight:300;letter-spacing:-.05em;color:' + A + ';font-variant-numeric:tabular-nums}',
      '.vt-cap{font-size:max(24px,calc(var(--bf) * .14));margin-top:.4em;color:var(--mu);letter-spacing:.02em}',
      /* texts */
      '.vt-k-texts{cursor:pointer}',
      '.vt-cards{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(var(--cols,3),1fr);grid-auto-rows:1fr;gap:22px;animation:vtIn .6s ease}',
      '.vt-card{border-radius:14px;background:var(--tr);padding:26px 30px;display:flex;align-items:center;overflow:hidden;line-height:1.28;font-weight:400;animation:vtIn .6s ease both}',
      '.vt-card:nth-child(2){animation-delay:.06s}.vt-card:nth-child(3){animation-delay:.12s}.vt-card:nth-child(4){animation-delay:.18s}.vt-card:nth-child(5){animation-delay:.24s}.vt-card:nth-child(6){animation-delay:.3s}',
      '.vt-ct{display:-webkit-box;-webkit-line-clamp:9;-webkit-box-orient:vertical;overflow:hidden}',
      '@keyframes vtIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
      /* board */
      '.vt-board{flex:1 1 auto;display:flex;flex-direction:column;justify-content:flex-start}',
      '.vt-tie{flex:none;margin:0 0 18px;padding:16px 24px;border-radius:14px;background:' + A + ';color:' + I + ';font-size:36px;line-height:1.2;font-weight:600}',
      '.vt-brow{display:flex;align-items:center;height:var(--bh,80px)}',
      '.vt-blab{flex:none;width:calc(var(--bfz,40px) * 5.6);display:flex;flex-direction:column;justify-content:center}',
      '.vt-bn{font-size:var(--bfz,40px);line-height:1.05;font-weight:500}',
      '.vt-bd{font-family:var(--mono,ui-monospace,monospace);font-size:24px;line-height:1.1;color:var(--mu);margin-top:2px}',
      '.vt-board .vt-track{flex:1 1 auto;height:calc(var(--bh,80px) * .34)}',
      '.vt-bp{flex:none;width:calc(var(--bfz,40px) * 3);text-align:right;font-size:calc(var(--bfz,40px) * 1.1);font-weight:500;letter-spacing:-.03em}',
      '.vt-brow.vt-lead .vt-fill{background:' + A + '}',
      '.vt-brow.vt-lead .vt-bp,.vt-brow.vt-lead .vt-bn{color:' + A + '}',
      '.vt-bn{display:flex;align-items:center;gap:.4em}.vt-bn::before{content:"";flex:none;width:.55em;height:.55em;border-radius:50%;background:var(--tc,' + A + ')}',
      '.vt-board .vt-fill{background:var(--tc,rgba(243,239,231,.84))}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  /* запуск в самом конце: все переменные модуля уже объявлены */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
