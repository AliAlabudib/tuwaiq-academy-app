/* Plays the exported screens as a real, full-width app: content scrolls, bars stay pinned to the phone's own edges. */
(function () {
  'use strict';
  var START = '64:3237', FIRST = '64:3320', stage = document.getElementById('stage'), PT = document.getElementById('pt'), PB = document.getElementById('pb'), PV = document.getElementById('pv');
  var S, V, k = 1, VH = 956, sat = 0, sab = 0, ct = 46, hc = 14, cur = null, hist = [], ovs = [], busy = false, loaded = {};
  var theme = document.querySelector('meta[name=theme-color]');

  var UA = navigator.userAgent, installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement);
  if (installed && /iPhone|iPod/.test(UA)) document.documentElement.className = 'app';
  /* the real height: iOS can report one status bar less than what it draws */
  function tall() { return document.documentElement.className === 'app' ? Math.max(innerHeight, Math.min(PV.offsetHeight, innerHeight + PT.offsetHeight)) : innerHeight; }
  function measure() {
    var w = innerWidth, h = tall(), desk = w / h > 0.75, sw = desk ? Math.min(w, Math.min(h * 0.93, 956) * 440 / 956) : w, sh = desk ? sw * 956 / 440 : h;
    k = sw / 440; VH = sh / k;
    sat = desk ? 0 : PT.offsetHeight / k; sab = desk ? 0 : PB.offsetHeight / k;
    ct = desk ? 0 : Math.max(0, 54 - Math.max(sat, 8)); hc = desk || sab > 0 ? 0 : 14; document.body.classList.toggle('pc', desk);
    stage.className = desk ? 'desk' : ''; var ph = document.getElementById('phone'); ph.style.display = desk ? 'block' : 'none';
    if (desk) { var e = 13 * k; ph.style.cssText = 'display:block;left:' + ((w - sw) / 2 - e) + 'px;top:' + ((h - sh) / 2 - e) + 'px;width:' + (sw + 2 * e) + 'px;height:' + (sh + 2 * e) + 'px;border-radius:' + 74 * k + 'px'; }
    stage.style.height = VH + 'px';
    stage.style.transform = 'translate(' + (w - sw) / 2 + 'px,' + (h - sh) / 2 + 'px) scale(' + k + ')';
    document.body.style.background = desk ? '#1b1433' : '';
    stage.desk = desk;
  }

  function el(c, p, st) { var e = document.createElement('div'); if (c) e.className = c; if (st) for (var x in st) e.style[x] = st[x]; if (p) p.appendChild(e); return e; }
  function px(n) { return n + 'px'; }
  function img(i, p, ox, oy) {
    if (!i) return null; var m = new Image(); m.decoding = 'async'; m.src = 'i/' + i[0] + '.webp'; m.alt = ''; m.draggable = false;
    m.style.cssText = 'left:' + (i[1] + (ox || 0)) + 'px;top:' + (i[2] + (oy || 0)) + 'px;width:' + i[3] + 'px;height:' + i[4] + 'px'; p.appendChild(m); return m;
  }

  /* variables */
  function ev(e) {
    if (e === null || typeof e !== 'object') return e;
    if ('v' in e) return V[e.v];
    var a = (e.a || []).map(ev);
    switch (e.f) {
      case 'EQUALS': return a[0] === a[1]; case 'NOT_EQUAL': return a[0] !== a[1];
      case 'AND': return a.every(Boolean); case 'OR': return a.some(Boolean); case 'NOT': return !a[0];
      case 'ADDITION': return a.reduce(function (x, y) { return x + y; }); case 'SUBTRACTION': return a[0] - a[1];
      case 'MULTIPLICATION': return a[0] * a[1]; case 'DIVISION': return a[0] / a[1];
      case 'GREATER_THAN': return a[0] > a[1]; case 'GREATER_THAN_OR_EQUAL': return a[0] >= a[1];
      case 'LESS_THAN': return a[0] < a[1]; case 'LESS_THAN_OR_EQUAL': return a[0] <= a[1];
    }
    return null;
  }
  function refreshText() { document.querySelectorAll('.t').forEach(function (t) { var v = V[t.v]; t.textContent = v == null ? '' : v; }); }

  /* actions */
  function run(list, ctx) {
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      switch (a[0]) {
        case 's': V[a[1]] = ev(a[2]); refreshText(); break;
        case 'i': for (var j = 0; j < a[1].length; j++) { if (a[1][j][0] === null || ev(a[1][j][0])) { run(a[1][j][1], ctx); break; } } break;
        case 'n': if (S[a[1]]) go(a[1], a); else tip(); break;
        case 'b': back(); break;
        case 'o': if (S[a[1]]) openOv(a[1], a); else tip(); break;
        case 'w': if (S[a[1]]) { closeOv(true); openOv(a[1], a); } else tip(); break;
        case 'c': closeOv(false, ctx && ctx.root); break;
        case 'h': if (ctx && ctx.w) variant(ctx.w, a[1], a[4]); break;
      }
    }
  }
  function tip() {
    var o = stage.querySelector('.tip'); if (o) o.remove();
    var t = el('tip', stage); t.textContent = 'الوضع الداكن في نسخة فيقما'; setTimeout(function () { t.style.opacity = 0; }, 1700); setTimeout(function () { t.remove(); }, 2000);
  }
  function later(root, sec, f) { root.timers.push(setTimeout(f, sec * 1000)); }
  function kill(root) { if (!root) return; root.timers.forEach(clearTimeout); root.timers = []; root.dead = true; }

  /* interactive parts that change state */
  /* keyboards and the text cursor keep the state drawn on their screen: the shared component has sample text */
  var STILL = /^(324|321|341):/;
  function variant(w, id, dur) {
    if (STILL.test(id)) return;
    var D = w.def, c = S[id], old = [].slice.call(w.childNodes); w.gen++; var gen = w.gen;
    var pic = id === D.c ? D.i : (D.alt && D.alt[id]) || (c && c.i); if (!pic) return;
    var fx = c ? D.r[2] / c.w : 1, fy = c ? D.r[3] / c.h : 1;
    if (id !== D.c && !(D.alt && D.alt[id])) pic = [pic[0], pic[1] * fx, pic[2] * fy, pic[3] * fx, pic[4] * fy];
    var m = img(pic, w); if (id !== D.c) w.style.zIndex = 5;
    var done = function () { old.forEach(function (o) { o.remove(); }); };
    if (dur > 0.04) { m.style.opacity = 0; var show = function () { m.style.opacity = ''; m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 1000, easing: 'linear' }).onfinish = done; }; if (m.decode) m.decode().then(show, show); else show(); }
    else if (m.decode) m.decode().then(done, done); else done();
    if (!c || !c.hs) return;
    c.hs.forEach(function (h) {
      if (h[2][0] === 'd') { later(w.root, Math.max(parseFloat(h[2].slice(1)) + (dur || 0), 0.05), function () { if (w.gen === gen) run(h[3], { w: w, root: w.root }); }); return; }
      if (h[2] !== 'k') return;
      var q = el('k', w, { left: px(h[1][0] * fx), top: px(h[1][1] * fy), width: px(h[1][2] * fx), height: px(h[1][3] * fy) });
      q.onclick = function (e) { e.stopPropagation(); run(h[3], { w: w, root: w.root }); };
    });
  }

  /* one screen */
  function build(id, over) {
    var s = S[id], FH = s.h, r = el(over ? 'ov' : 'scr'), H = {}, W = [];
    r.sid = id; r.timers = [];
    var bg = Array.isArray(s.bg) ? 'rgba(' + s.bg.join(',') + ')' : '';
    var full = FH >= 900 && s.w > 430, glass = full && (!Array.isArray(s.bg) || s.bg[3] < 1), alignMid = glass && Array.isArray(s.bg);
    if (!full) {
      var toast = FH < 80, dimEl = null; if (!toast) { dimEl = el('dim', r); dimEl.onclick = function () { closeOv(false, r); }; } else r.style.pointerEvents = 'none';
      var y = toast ? VH - 136 - FH : (VH - FH) / 2; if (over === 'M' && !toast) y = VH - FH - 27;
      var b = el('sheet', r, { left: px((440 - s.w) / 2), top: px(Math.max(y, 10)), width: px(s.w), height: px(FH), background: bg, borderRadius: px(toast ? 99 : 31.6), boxShadow: '0 14px 40px rgba(26,20,48,.25)' });
      r.card = b; r.dim = dimEl; H.b = b; img(s.i, b); hot(b);
      return r;
    }
    if (bg) r.style.background = s.ob ? s.bc : bg;
    if (glass) {
      var low = !alignMid || !s.i || s.i[2] + s.i[4] > FH - 8, dy = low ? VH - FH : Math.max(10, (VH - s.i[4]) / 2) - s.i[2], g = el('h', r, { transform: 'translateY(' + dy + 'px)' }); H.b = g; var pic = img(s.i, g);
      if (!alignMid && pic) { r.insertBefore(el('dim', null), g); if (s.i[2] > 60 && s.i[2] < 700) { pic.style.borderRadius = '28px 28px 0 0'; g.insertBefore(el('b', null, { left: 0, top: px(s.i[2] + 40), width: '440px', height: px(500 - s.i[2]), background: '#fff' }), pic); } }
      (s.pin || []).forEach(function (p, j) { var q = el('h', g); H['p' + j] = q; img(p.i, q, p.x, p.y); });
      hot(r); return r;
    }
    if (id === START) { splash(r); return r; }
    var pins = s.pin || [], bots = pins.filter(function (p) { return p.b === 'B' && !(p.h > 105 && p.h < 118 && p.x > 1); });
    var pinTop = bots.length ? Math.min.apply(null, bots.map(function (p) { return p.y; })) : FH;
    var need;
    if (s.ob) need = VH;
    else if (s.sc) need = VH;
    else if (FH > 975) need = FH - ct - (bots.length ? hc : 0);
    else need = Math.max(VH, (s.ext || 0) - ct + (FH - pinTop) - (bots.length ? hc : 0) + 14);
    var sc = el('sc' + (need <= VH + 1 ? ' no' : ''), r, { top: 0, height: px(VH) }), inn = el('in', sc, { height: px(Math.max(need, VH)) });
    r.sc = sc;
    if (s.ob) {
      var bh = el('h', inn, { transform: 'translateY(' + Math.min(0, VH - FH) + 'px)' }); img(s.ob.i, bh); r.scene = bh;
    } else { 
      if (s.map) { var mb = el('h', inn, { transform: 'translateY(' + -ct + 'px)' }), md = el('sc', mb, { top: 0, height: px(s.map.h) }), mi = el('in', md, { height: px(s.map.H) }); md.style.overscrollBehavior = 'auto'; H.m = el('h', mi); img(s.map.i, H.m); el('b', mb, { left: 0, top: '568.6px', width: '440px', height: '400px', background: '#fff', borderRadius: '31.6px 31.6px 0 0' }); }
      H.b = el('h', inn, { transform: 'translateY(' + -ct + 'px)' }); img(s.i, H.b); }
    if (s.sc) {
      var top = s.sc.y - ct, bot = VH - (FH - s.sc.y - s.sc.h) + (pins.length ? hc : 0);
      var c2 = el('sc' + (s.sc.H <= bot - top + 1 ? ' no' : ''), r, { top: px(top), height: px(bot - top) }), i2 = el('in', c2, { height: px(Math.max(s.sc.H, bot - top)) });
      H.s = el('h', i2, { transform: 'translateY(' + -s.sc.y + 'px)' }); img(s.sc.i, H.s, 0, s.sc.y); r.sc = c2;
    }
    pins.forEach(function (p, j) {
      var q = el('h', r, { transform: 'translateY(' + (p.b === 'T' ? -ct : VH - FH + hc) + 'px)' }); H['p' + j] = q;
      (s.bl || []).forEach(function (b) { if (b[0] === 'p' + j) { var f = 'blur(' + Math.min(b[6] / 2, 20) + 'px)'; el('b', q, { left: px(b[1]), top: px(b[2]), width: px(b[3]), height: px(b[4]), borderRadius: px(b[5]), backdropFilter: f, webkitBackdropFilter: f }); } });
      if (p.f) el('b', q, { left: 0, top: px(p.y), width: '440px', height: px(p.h + 60), background: '#fff' });
      if (p.g) el('b', q, { left: '18px', top: px(p.y + 9), width: '404px', height: '72px', borderRadius: '99px', background: 'rgba(255,255,255,.5)', backdropFilter: 'blur(12px)', webkitBackdropFilter: 'blur(12px)' });
      var t = q; if (s.ob && p.x !== undefined && j === 0) { t = el('h', q); r.strip = t; r.stripX = p.x; t.style.transform = 'translateX(' + p.x + 'px)'; img(p.i, t, 0, p.y); } else img(p.i, q, p.x, p.y);
    });
    if (s.ob) { H.b = el('h', r, { transform: 'translateY(' + -ct + 'px)' }); s.ob.pill.forEach(function (p) { img(p.i, H.b, p.r[0], p.r[1]); }); }
    hot(r);
    return r;

    function hot(root) {
      (s.wd || []).forEach(function (d, j) { var h = H[d.h] || H.b, w = el('w', h, { left: px(d.r[0]), top: px(d.r[1]), width: px(d.r[2]), height: px(d.r[3]) }); if (d.c === '617:2991') w.className = 'w as'; w.def = d; w.root = r; w.gen = 0; img(d.i, w); W[j] = w; });
      (s.tx || []).forEach(function (t) {
        var h = H[t[0]] || H.b, R = t[1], one = R[3] < t[3] * 2.1, c = t[5], n = el('t', h), st = n.style; n.v = t[2];
        var wt = /Bold/.test(t[4]) ? (/Semi/.test(t[4]) ? 600 : 700) : /Medium/.test(t[4]) ? 500 : /Light/.test(t[4]) ? 300 : 400;
        st.cssText = 'top:' + R[1] + 'px;font-size:' + t[3] + 'px;font-weight:' + wt + ';line-height:' + (one ? R[3] : t[7] || t[3] * 1.25) + 'px;color:' + (Array.isArray(c) ? 'rgba(' + c.join(',') + ')' : '#1a1430') + ';';
        var ctr = t[6] === 'CENTER';
        if (one) { st.whiteSpace = 'nowrap'; if (ctr) { st.left = px(R[0] + R[2] / 2); st.transform = 'translateX(-50%)'; } else st.right = px(-(R[0] + R[2])); }
        else { st.left = px(R[0]); st.width = px(R[2]); st.textAlign = ctr ? 'center' : 'right'; }
        st.direction = 'rtl'; n.dir = 'auto'; n.textContent = V[t[2]] == null ? '' : V[t[2]];
      });
      (s.hs || []).forEach(function (h) {
        var w = h[4] >= 0 ? W[h[4]] : null, ctx = { w: w, root: r };
        if (h[2][0] === 'd') { var g = w ? w.gen : 0; later(r, Math.max(parseFloat(h[2].slice(1)), 0.02), function () { if (!r.dead && (!w || w.gen === g)) run(h[3], ctx); }); return; }
        if (h[2] === 'g') { swipe(r, h[3], ctx); return; }
        if (h[2] !== 'k' || !h[1]) return;
        var host = w || H[h[0]] || H.b, ox = w ? s.wd[h[4]].r[0] : 0, oy = w ? s.wd[h[4]].r[1] : 0;
        var q = el('k', host, { left: px(h[1][0] - ox), top: px(h[1][1] - oy), width: px(h[1][2]), height: px(h[1][3]) });
        q.onclick = function (e) { e.stopPropagation(); run(h[3], ctx); };
      });
    }
  }
  function swipe(r, act, ctx) {
    var x = 0, y = 0;
    r.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    r.addEventListener('touchend', function (e) { var d = e.changedTouches[0].clientX - x, v = Math.abs(e.changedTouches[0].clientY - y); if (d < -45 && Math.abs(d) > v * 1.4) run(act, ctx); }, { passive: true });
  }
  function splash(r) {
    r.style.background = '#fff';
    var v = document.createElement('video'), gone = false; v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = 'splash.mp4'; r.appendChild(v);
    function next() { if (gone || r.dead) return; gone = true; go(FIRST, ['n', FIRST, 'D', '', 0.35], true); }
    v.addEventListener('playing', function () { later(r, 5.6, next); });
    var p = v.play(); if (p && p.catch) p.catch(function () { v.remove(); img(S[START].i, r, 0, -54); later(r, 2, next); });
    later(r, 12, next); r.onclick = next;
  }

  /* images */
  function pics(id) {
    var s = S[id], o = []; if (!s) return o; function a(i) { if (i) o.push(i[0]); }
    a(s.i); (s.pin || []).forEach(function (p) { a(p.i); }); (s.wd || []).forEach(function (w) { a(w.i); for (var x in w.alt) a(w.alt[x]); }); if (s.sc) a(s.sc.i); if (s.map) a(s.map.i); if (s.ob) { a(s.ob.i); s.ob.pill.forEach(function (p) { a(p.i); }); } return o;
  }
  function load(h) { return loaded[h] || (loaded[h] = new Promise(function (f) { var m = new Image(); m.onload = m.onerror = function () { f(); }; m.src = 'i/' + h + '.webp'; })); }
  function ready(id) { return Promise.race([Promise.all(pics(id).map(load)), new Promise(function (f) { setTimeout(f, 6000); })]); }
  function dests(list, o) { list.forEach(function (a) { if ('now'.indexOf(a[0]) >= 0 && S[a[1]]) o[a[1]] = 1; if (a[0] === 'i') a[1].forEach(function (b) { if (b[0] === null || ev(b[0])) dests(b[1], o); }); }); }
  function ahead(id) {
    var o = {}; (S[id].hs || []).forEach(function (h) { dests(h[3], o); }); var q = []; Object.keys(o).forEach(function (d) { q = q.concat(pics(d)); });
    var i = 0; (function step() { if (i >= q.length || cur.sid !== id) return; Promise.all(q.slice(i, i += 4).map(load)).then(step); })();
  }

  function paint(id) { if (stage.desk) return; var s = S[id]; if (theme.content !== s.tc) theme.content = s.tc || '#ffffff'; document.documentElement.style.background = document.body.style.background = s.bc || '#fff'; }

  /* moving around */
  function go(id, a, fresh, isBack, pos) {
    if (busy) return; busy = true;
    ready(id).then(function () {
      var old = cur, r = build(id), dur = a && a[2] !== 'I' ? (a[4] || 0.2) : 0; if (old && !fresh && !isBack && old.sid !== id) hist.push([old.sid, old.sc ? old.sc.scrollTop : 0]);
      if (id === START) hist = [];
      var layers = ovs; ovs = []; kill(old); layers.forEach(kill);
      stage.insertBefore(r, old ? old.nextSibling : null); cur = r; if (r.sc) { if (pos) r.sc.scrollTop = pos; else if (S[id].se) r.sc.scrollTop = 9999; }
      if (id === FIRST) setTimeout(offer, 700);
      paint(id); if (dur && old) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 1000, easing: 'ease-out' });
      layers.forEach(function (o) { if (dur) o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 1000, fill: 'forwards' }); });
      if (old && old.strip && r.strip) {
        r.strip.animate([{ transform: 'translateX(' + old.stripX + 'px)' }, { transform: 'translateX(' + r.stripX + 'px)' }], { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' });
        old.strip.style.opacity = 0;
      }
      setTimeout(function () { if (old) old.remove(); layers.forEach(function (o) { o.remove(); }); busy = false; }, dur * 1000 + 20);
      setTimeout(function () { if (cur === r) ahead(id); }, 250);
    });
  }
  function back() {
    if (ovs.length) { closeOv(); return true; }
    var h = hist.pop(); if (!h) { if (cur && cur.sid !== FIRST) go('283:15169', ['n', '', 'D', '', 0.2], true); return false; }
    go(h[0], ['n', h[0], 'D', '', 0.2], false, true, h[1]); return true;
  }
  function openOv(id, a) {
    if (S[id].h < 80) ovs.slice().forEach(function (o) { if (S[o.sid].h < 80) closeOv(true, o); });
    ready(id).then(function () {
      var r = build(id, a[2] === 'M' ? 'M' : 'D'), d = (a[4] || 0.2) * 1000; ovs.push(r); stage.appendChild(r);
      if (a[2] === 'M') { var t = r.card || r; t.animate([{ transform: 'translateY(' + VH + 'px)' }, { transform: 'none' }], { duration: d, easing: 'cubic-bezier(.2,.8,.2,1)' }); if (r.dim) r.dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: d }); }
      else if (a[2] !== 'I') r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: d, easing: 'ease-out' });
    });
  }
  function closeOv(now, which) {
    var i = which ? ovs.indexOf(which) : ovs.length - 1; if (i < 0) return; var o = ovs.splice(i, 1)[0]; kill(o);
    if (now) { setTimeout(function () { o.remove(); }, 160); return; }
    o.style.pointerEvents = 'none'; o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = function () { o.remove(); };
  }

  var last = '', rt;
  function sizes() { return [innerWidth, Math.round(tall() / 2), PT.offsetHeight, PB.offsetHeight].join(); }
  function relayout() {
    if (!S || sizes() === last) return; if (busy) { again(150); return; } last = sizes(); measure();
    if (cur && cur.sid !== START) { var id = cur.sid, p = cur.sc ? cur.sc.scrollTop : 0; kill(cur); cur.remove(); var r = build(id); stage.insertBefore(r, stage.firstChild); cur = r; if (r.sc) r.sc.scrollTop = p; paint(id); }
  }
  function again(t) { clearTimeout(rt); rt = setTimeout(relayout, t); }
  addEventListener('resize', function () { again(120); });
  addEventListener('pageshow', function () { again(60); });
  /* the notch and home bar sizes can arrive after the first paint */
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { again(30); }); ro.observe(PT); ro.observe(PB); ro.observe(PV); }
  [300, 1000, 2500].forEach(function (t) { setTimeout(relayout, t); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  history.replaceState(0, ''); history.pushState(1, '');
  addEventListener('popstate', function () { history.pushState(1, ''); back(); });
  /* Android browsers can hide their own bars; iPhone Safari cannot, there "Add to Home Screen" does it. */
  if (/Android/.test(navigator.userAgent)) addEventListener('click', function f() { removeEventListener('click', f, true); var d = document.documentElement; if (d.requestFullscreen && !matchMedia('(display-mode: standalone)').matches) d.requestFullscreen({ navigationUI: 'hide' }).catch(function () {}); }, true);

  /* installing: on the home screen it opens full screen, with no browser bars */
  var iph = /iPhone|iPod/.test(UA) && !/Instagram|Snapchat|FBAN|FBAV|Twitter|TikTok|musical_ly/.test(UA), ask = null, asked = false;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  function seen(v) { try { if (v) localStorage.setItem('inst', 1); return localStorage.getItem('inst'); } catch (e) { return null; } }
  function offer() {
    if (asked || installed || stage.desk || !(iph || ask) || seen()) return; asked = true;
    var b = el('inst', document.body), share = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0L8 7m4-4 4 4M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>', plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
    b.innerHTML = '<div class="shade"></div><div class="card" role="dialog" aria-label="افتحه كتطبيق"><div class="top"><img src="icon.png" alt=""><div><b>افتحه كتطبيق كامل</b><span>بدون متجر وبدون حساب</span></div></div>' +
      (iph ? '<ol><li><i>' + share + '</i><span>اضغط زر المشاركة <small>إذا ما ظهر لك، تحصله داخل زر النقاط ···</small></span></li><li><i>' + plus + '</i><span>اختر «إضافة إلى الشاشة الرئيسية»</span></li></ol><button class="no main">كمّل هنا</button>' : '<button class="yes main">ثبّت التطبيق</button><button class="no">كمّل هنا</button>') + '</div>';
    var c = b.querySelector('.card'); c.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); b.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    function close() { seen(1); b.style.pointerEvents = 'none'; b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = function () { b.remove(); }; }
    b.querySelector('.no').onclick = b.firstChild.onclick = close;
    var y = b.querySelector('.yes'); if (y) y.onclick = function (e) { e.stopPropagation(); ask.prompt(); ask.userChoice.then(close, close); };
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').catch(function () {});
  /* once installed, every picture is brought in quietly so the app also works without internet */
  function keepAll() {
    if (!installed) return; var o = {}; Object.keys(S).forEach(function (id) { pics(id).forEach(function (h) { o[h] = 1; }); }); var q = Object.keys(o), i = 0;
    (function step() { if (i >= q.length) return; Promise.all(q.slice(i, i += 6).map(function (h) { return fetch('i/' + h + '.webp').catch(function () {}); })).then(function () { setTimeout(step, 60); }); })();
  }

  fetch('data.json').then(function (r) { return r.json(); }).then(function (d) {
    S = d.s; V = d.v; last = sizes(); measure();
    var q = new URLSearchParams(location.search).get('s'); window.__app = { go: function (i) { go(i, ['n', i, 'I']); }, S: S, V: V, state: function () { return { cur: cur && cur.sid, ovs: ovs.map(function (o) { return o.sid; }), hist: hist.length, VH: VH, busy: busy }; } };
    go(q && S[q] ? q : START, null, true);
    setTimeout(keepAll, 9000);
    pics(FIRST).concat(pics('64:3334'), pics('64:3348')).forEach(load);
  });
})();
