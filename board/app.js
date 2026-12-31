/* ============================================================
   Nesma's Math Corner — Shared Whiteboard (core)
   Static front end (GitHub Pages) + Cloudflare Worker (Durable Object)
   Geometry tools live in geo.js and plug in through EXT.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- config ---------- */
  var SYNC_HOST = window.NMC_SYNC_HOST ||
    (new URLSearchParams(location.search).get('sync') || 'wss://nesma-board.example.workers.dev'); // set at deploy time
  var PALETTE = ['#561B9B', '#111827', '#1D4ED8', '#DC2626', '#EA580C',
                 '#16A34A', '#DB2777', '#0F766E', '#F59E0B', '#FFFFFF'];
  var WIDTHS = [2, 4, 7, 12];
  var STICKY_BG = ['#FFEFB3', '#D7F5C4', '#D6E9FF', '#FFD8E6', '#EADFFF'];
  var PEER_COLORS = ['#7C3AED', '#0EA5E9', '#F97316', '#10B981', '#EC4899', '#F59E0B', '#6366F1'];
  var MAX_IMG = 1500;
  var UNIT = 40; /* world px per grid unit */

  /* ---------- helpers ---------- */
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function nowMs() { return Date.now(); }

  /* ---------- DOM ---------- */
  var canvas = document.getElementById('board');
  var wrap = document.getElementById('canvasWrap');
  var ctx = canvas.getContext('2d');
  var statusPill = document.getElementById('statusPill');
  var presenceEl = document.getElementById('presence');
  var emptyHint = document.getElementById('emptyHint');
  var netBanner = document.getElementById('netBanner');
  var ta = document.getElementById('textEditor');
  var taWrap = document.getElementById('textEditorWrap');

  /* ---------- extension points (geo.js) ---------- */
  var EXT = { draw: {}, bbox: {}, hit: {}, move: {} };

  /* ---------- state ---------- */
  var S = {
    doc: { v: 1, els: [] },
    view: { x: 30, y: 30, k: 1 },
    mode: 'board',
    tool: 'pen',
    gtool: 'segment',
    color: PALETTE[0],
    width: 4,
    stickyColor: STICKY_BG[0],
    snap: true,
    labels: true,
    polySides: 5,
    pending: null,
    sel: null,
    room: 'nesma',
    me: { id: uid(), name: '', color: '#7C3AED' },
    peers: [],
    cursors: {},
    ws: null,
    connected: false,
    retries: 0,
    undo: [],
    redo: [],
    draft: null,
    crop: null,
    cardResize: null,
    drag: null,
    panning: null,
    erasing: null,
    editing: null,
    dirty: true,
    space: false
  };

  /* ---------- identity ---------- */
  try {
    S.me.name = localStorage.getItem('nmc-name') || '';
    S.me.color = localStorage.getItem('nmc-color') || PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
  } catch (e) {}

  /* ---------- room ---------- */
  (function initRoom() {
    var p = new URLSearchParams(location.search);
    var r = (p.get('room') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
    if (!r) {
      r = 'nesma';
      p.set('room', r);
      try { history.replaceState(null, '', location.pathname + '?' + p.toString()); } catch (e) {}
    }
    S.room = r;
  })();

  /* ============================================================
     local backup
     ============================================================ */
  var lsKey = 'nmc-board-' + S.room;
  var saveTimer = null;
  function saveLocal() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(lsKey, JSON.stringify(S.doc)); } catch (e) {}
    }, 400);
  }
  function readLocal() {
    try {
      var raw = localStorage.getItem(lsKey);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return d && d.els ? d : null;
    } catch (e) { return null; }
  }

  /* ============================================================
     sync
     ============================================================ */
  function setStatus(mode, text) {
    statusPill.className = 'status ' + mode;
    statusPill.querySelector('.label').textContent = text;
  }

  function send(msg) {
    if (S.ws && S.ws.readyState === 1) {
      try { S.ws.send(JSON.stringify(msg)); } catch (e) {}
    }
  }
  function sendOps(ops) { if (ops && ops.length) send({ t: 'ops', ops: ops }); }

  function connect() {
    if (!SYNC_HOST || SYNC_HOST.indexOf('example') >= 0) {
      setStatus('local', 'وضع محلي');
      return;
    }
    setStatus('off', 'بيتصل…');
    var url = SYNC_HOST + '/?room=' + encodeURIComponent(S.room);
    var ws;
    try { ws = new WebSocket(url); } catch (e) { scheduleReconnect(); return; }
    S.ws = ws;

    ws.onopen = function () {
      S.connected = true;
      S.retries = 0;
      setStatus('on', 'متصل');
      netBanner.hidden = true;
      send({ t: 'hello', id: S.me.id, name: S.me.name || 'ضيف', color: S.me.color });
    };
    ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      handleMsg(msg);
    };
    ws.onclose = function () {
      if (S.connected) setStatus('off', 'بحاول أرجع');
      S.connected = false;
      netBanner.hidden = false;
      scheduleReconnect();
    };
    ws.onerror = function () {};
  }

  function scheduleReconnect() {
    S.retries++;
    var wait = Math.min(8000, 700 * Math.pow(1.6, Math.min(S.retries, 8)));
    setTimeout(connect, wait);
  }

  function handleMsg(msg) {
    if (msg.t === 'init') {
      var serverEls = (msg.doc && msg.doc.els) || [];
      if (S.wasConnected) {
        /* reconnect after a drop: keep what was drawn offline and push it */
        var have = {};
        for (var si = 0; si < serverEls.length; si++) have[serverEls[si].id] = 1;
        var missing = [];
        for (var li = 0; li < S.doc.els.length; li++) {
          if (!have[S.doc.els[li].id]) missing.push(S.doc.els[li]);
        }
        S.doc = msg.doc || { v: 1, els: [] };
        if (missing.length) {
          for (var mi = 0; mi < missing.length; mi++) S.doc.els.push(missing[mi]);
          sendOps([{ k: 'add', els: missing }]);
          toast('رجع الاتصال — اتزامنت ' + missing.length + ' حاجة اترسمت وانت مش متصلة');
        }
        saveLocal();
        S.peers = msg.peers || [];
        renderPresence();
        S.dirty = true;
        updateEmptyHint();
        return;
      }
      S.wasConnected = true;
      var local = readLocal();
      if (serverEls.length === 0 && local && local.els.length) {
        S.doc = local;
        sendOps([{ k: 'set', doc: S.doc }]);
      } else {
        S.doc = msg.doc || { v: 1, els: [] };
        saveLocal();
      }
      S.peers = msg.peers || [];
      S.cursors = {};
      renderPresence();
      S.dirty = true;
      updateEmptyHint();
      if (!S.didFit && S.doc.els.length) { S.didFit = true; fitView(); }
      return;
    }
    if (msg.t === 'ops') { applyOps(msg.ops, msg.from); return; }
    if (msg.t === 'peers') { S.peers = msg.peers || []; renderPresence(); return; }
    if (msg.t === 'cursor') {
      if (msg.from === S.me.id) return;
      S.cursors[msg.from] = { x: msg.x, y: msg.y, ts: nowMs() };
      S.dirty = true;
      return;
    }
    if (msg.t === 'bye') { delete S.cursors[msg.from]; S.dirty = true; return; }
  }

  function applyOps(ops) {
    if (!ops) return;
    for (var i = 0; i < ops.length; i++) {
      var op = ops[i];
      if (op.k === 'add') {
        var list = op.els || (op.el ? [op.el] : []);
        for (var j = 0; j < list.length; j++) {
          var el = list[j], exists = false;
          for (var m = 0; m < S.doc.els.length; m++) if (S.doc.els[m].id === el.id) { exists = true; break; }
          if (!exists) S.doc.els.push(el);
        }
      } else if (op.k === 'upd') {
        for (var n = 0; n < S.doc.els.length; n++) {
          if (S.doc.els[n].id === op.id) { Object.assign(S.doc.els[n], op.patch); break; }
        }
      } else if (op.k === 'del') {
        var ids = op.ids || [];
        S.doc.els = S.doc.els.filter(function (e) { return ids.indexOf(e.id) < 0; });
      } else if (op.k === 'clear') {
        S.doc.els = [];
      } else if (op.k === 'set') {
        S.doc = op.doc && op.doc.els ? op.doc : { v: 1, els: [] };
      }
    }
    S.dirty = true;
    saveLocal();
    updateEmptyHint();
  }

  /* ============================================================
     local ops
     ============================================================ */
  function pushUndo(entry) {
    S.undo.push(entry);
    if (S.undo.length > 120) S.undo.shift();
    S.redo.length = 0;
  }

  function commitNew(el) {
    S.doc.els.push(el);
    sendOps([{ k: 'add', els: [el] }]);
    pushUndo({ undo: [{ k: 'del', ids: [el.id] }], redo: [{ k: 'add', els: [el] }] });
    S.dirty = true;
    saveLocal();
    updateEmptyHint();
  }

  function patchEl(el, patch, oldVals, record) {
    Object.assign(el, patch);
    sendOps([{ k: 'upd', id: el.id, patch: patch }]);
    if (record && oldVals) {
      pushUndo({ undo: [{ k: 'upd', id: el.id, patch: oldVals }], redo: [{ k: 'upd', id: el.id, patch: patch }] });
    }
    S.dirty = true;
    saveLocal();
  }

  function deleteEls(els) {
    if (!els.length) return;
    var ids = els.map(function (e) { return e.id; });
    var copies = els.map(function (e) { return JSON.parse(JSON.stringify(e)); });
    S.doc.els = S.doc.els.filter(function (e) { return ids.indexOf(e.id) < 0; });
    sendOps([{ k: 'del', ids: ids }]);
    pushUndo({ undo: [{ k: 'add', els: copies }], redo: [{ k: 'del', ids: ids }] });
    if (S.sel && ids.indexOf(S.sel) >= 0) S.sel = null;
    S.dirty = true;
    saveLocal();
    updateEmptyHint();
  }

  function undo() {
    var e = S.undo.pop();
    if (!e) return;
    applyOps(e.undo);
    sendOps(e.undo);
    S.redo.push(e);
  }
  function redo() {
    var e = S.redo.pop();
    if (!e) return;
    applyOps(e.redo);
    sendOps(e.redo);
    S.undo.push(e);
  }

  /* ============================================================
     geometry helpers
     ============================================================ */
  function toWorld(cx, cy) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (cx - r.left - S.view.x) / S.view.k,
      y: (cy - r.top - S.view.y) / S.view.k
    };
  }
  function toScreen(p) {
    return { x: p.x * S.view.k + S.view.x, y: p.y * S.view.k + S.view.y };
  }

  function fontFor(size) { return '600 ' + size + 'px Cairo, "Segoe UI", Tahoma, sans-serif'; }

  function elBBox(el) {
    if (EXT.bbox[el.type]) return EXT.bbox[el.type](el);
    if (el.type === 'card') {
      return { x: el.x - 4, y: el.y - 4, w: el.w + 8, h: (el.qh || 0) + (el.aw || 0) + 8 };
    }
    if (el.type === 'stroke') {
      var xs = [], ys = [];
      for (var i = 0; i < el.points.length; i++) { xs.push(el.points[i][0]); ys.push(el.points[i][1]); }
      var pad = (el.width || 2) / 2 + 2;
      return {
        x: Math.min.apply(null, xs) - pad, y: Math.min.apply(null, ys) - pad,
        w: Math.max.apply(null, xs) - Math.min.apply(null, xs) + pad * 2,
        h: Math.max.apply(null, ys) - Math.min.apply(null, ys) + pad * 2
      };
    }
    if (el.type === 'shape') {
      return {
        x: Math.min(el.x1, el.x2), y: Math.min(el.y1, el.y2),
        w: Math.abs(el.x2 - el.x1), h: Math.abs(el.y2 - el.y1)
      };
    }
    if (el.type === 'text') {
      ctx.font = fontFor(el.size || 24);
      var lines = String(el.text || '').split('\n');
      var w = 10;
      for (var j = 0; j < lines.length; j++) w = Math.max(w, ctx.measureText(lines[j]).width);
      return { x: el.x, y: el.y, w: w, h: lines.length * (el.size || 24) * 1.35 };
    }
    return { x: el.x, y: el.y, w: el.w, h: el.h };
  }

  function hitEl(el, p) {
    if (EXT.hit[el.type]) return EXT.hit[el.type](el, p);
    var b = elBBox(el);
    var tol = 6 / S.view.k;
    return p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol;
  }

  function hitTest(p) {
    for (var i = S.doc.els.length - 1; i >= 0; i--) {
      if (hitEl(S.doc.els[i], p)) return S.doc.els[i];
    }
    return null;
  }

  function findEl(id) {
    for (var i = 0; i < S.doc.els.length; i++) if (S.doc.els[i].id === id) return S.doc.els[i];
    return null;
  }

  function contentBBox(filter) {
    var b = null;
    for (var i = 0; i < S.doc.els.length; i++) {
      var el = S.doc.els[i];
      if (filter && !filter(el)) continue;
      var e = elBBox(el);
      if (!b) b = { x: e.x, y: e.y, x2: e.x + e.w, y2: e.y + e.h };
      else {
        b.x = Math.min(b.x, e.x); b.y = Math.min(b.y, e.y);
        b.x2 = Math.max(b.x2, e.x + e.w); b.y2 = Math.max(b.y2, e.y + e.h);
      }
    }
    return b ? { x: b.x, y: b.y, w: b.x2 - b.x, h: b.y2 - b.y } : null;
  }

  /* ============================================================
     image cache
     ============================================================ */
  var imgCache = {};
  function getImg(el) {
    var c = imgCache[el.id];
    if (c && c.src === el.src) return c.img;
    var img = new Image();
    img.onload = function () { S.dirty = true; };
    img.src = el.src;
    imgCache[el.id] = { src: el.src, img: img };
    return img;
  }

  /* ============================================================
     drawing
     ============================================================ */
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function wrapLines(c, text, maxW) {
    var out = [];
    var paras = String(text).split('\n');
    for (var p = 0; p < paras.length; p++) {
      var words = paras[p].split(' ');
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var test = line ? line + ' ' + words[i] : words[i];
        if (c.measureText(test).width > maxW && line) { out.push(line); line = words[i]; }
        else line = test;
      }
      out.push(line);
    }
    return out;
  }

  function drawEl(c, el) {
    if (EXT.draw[el.type]) { c.save(); EXT.draw[el.type](c, el); c.restore(); return; }
    c.save();
    if (el.type === 'stroke') {
      var pts = el.points;
      if (!pts || !pts.length) { c.restore(); return; }
      c.strokeStyle = el.color;
      c.lineWidth = el.width;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (el.tool === 'marker') c.globalAlpha = 0.32;
      if (pts.length === 1) {
        c.fillStyle = el.color;
        c.beginPath();
        c.arc(pts[0][0], pts[0][1], Math.max(0.8, el.width / 2), 0, Math.PI * 2);
        c.fill();
        c.restore();
        return;
      }
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) / 2;
        var my = (pts[i][1] + pts[i + 1][1]) / 2;
        c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      var last = pts[pts.length - 1];
      c.lineTo(last[0], last[1]);
      c.stroke();
    } else if (el.type === 'shape') {
      c.strokeStyle = el.color;
      c.lineWidth = el.width;
      c.lineCap = 'round';
      var x1 = el.x1, y1 = el.y1, x2 = el.x2, y2 = el.y2;
      if (el.shape === 'rect') {
        c.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (el.shape === 'ellipse') {
        c.beginPath();
        c.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (el.shape === 'line') {
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      } else if (el.shape === 'arrow') {
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        var ang = Math.atan2(y2 - y1, x2 - x1);
        var head = Math.max(12, el.width * 3.2);
        c.beginPath();
        c.moveTo(x2, y2);
        c.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
        c.moveTo(x2, y2);
        c.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
        c.stroke();
      }
    } else if (el.type === 'text') {
      c.fillStyle = el.color;
      c.font = fontFor(el.size || 24);
      c.textBaseline = 'top';
      c.direction = 'rtl';
      var lines = String(el.text || '').split('\n');
      for (var k = 0; k < lines.length; k++) {
        c.fillText(lines[k], el.x + el.w, el.y + k * (el.size || 24) * 1.35);
      }
    } else if (el.type === 'sticky') {
      roundRect(c, el.x, el.y, el.w, el.h, 10);
      c.fillStyle = el.bg || STICKY_BG[0];
      c.fill();
      c.strokeStyle = 'rgba(90,60,20,.16)';
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = '#3A2A10';
      c.font = fontFor(el.size || 19);
      c.textBaseline = 'top';
      c.direction = 'rtl';
      var tl = wrapLines(c, String(el.text || ''), el.w - 24);
      for (var q = 0; q < tl.length; q++) {
        c.fillText(tl[q], el.x + el.w - 12, el.y + 12 + q * (el.size || 19) * 1.45);
      }
    } else if (el.type === 'card') {
      var cimg = getImg(el);
      c.save();
      roundRect(c, el.x, el.y, el.w, el.qh + el.aw, 12);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.clip();
      if (cimg && cimg.complete && cimg.naturalWidth) {
        c.drawImage(cimg, el.x, el.y, el.w, el.qh);
      }
      c.restore();
      c.save();
      c.setLineDash([8, 6]);
      c.strokeStyle = '#D9CEEA';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(el.x, el.y + el.qh);
      c.lineTo(el.x + el.w, el.y + el.qh);
      c.stroke();
      c.restore();
      roundRect(c, el.x, el.y, el.w, el.qh + el.aw, 12);
      c.strokeStyle = '#E4DCF0';
      c.lineWidth = 1.5;
      c.stroke();
      c.font = '700 12px Cairo, sans-serif';
      c.fillStyle = '#B9A7D4';
      c.direction = 'rtl';
      c.textBaseline = 'top';
      c.fillText('الحل', el.x + el.w - 12, el.y + el.qh + 8);
      c.textBaseline = 'alphabetic';
    } else if (el.type === 'image') {
      var img = getImg(el);
      if (img && img.complete && img.naturalWidth) {
        c.drawImage(img, el.x, el.y, el.w, el.h);
      } else {
        c.fillStyle = '#F3EFFA';
        c.fillRect(el.x, el.y, el.w, el.h);
        c.strokeStyle = '#D9CEEA';
        c.strokeRect(el.x, el.y, el.w, el.h);
      }
    }
    c.restore();
  }

  function render() {
    var dpr = window.devicePixelRatio || 1;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    var step = UNIT * S.view.k;
    if (S.mode === 'geo' && step > 10) {
      ctx.save();
      ctx.strokeStyle = '#EEE9F8';
      ctx.lineWidth = 1;
      var ox = ((S.view.x % step) + step) % step;
      var oy = ((S.view.y % step) + step) % step;
      ctx.beginPath();
      for (var gx = ox; gx < w; gx += step) { ctx.moveTo(Math.round(gx) + .5, 0); ctx.lineTo(Math.round(gx) + .5, h); }
      for (var gy = oy; gy < h; gy += step) { ctx.moveTo(0, Math.round(gy) + .5); ctx.lineTo(w, Math.round(gy) + .5); }
      ctx.stroke();
      ctx.restore();
    } else if (step > 12) {
      ctx.save();
      ctx.fillStyle = '#EDE7F6';
      var ox2 = ((S.view.x % step) + step) % step;
      var oy2 = ((S.view.y % step) + step) % step;
      for (var gx2 = ox2; gx2 < w; gx2 += step) {
        for (var gy2 = oy2; gy2 < h; gy2 += step) {
          ctx.fillRect(gx2, gy2, 1.6, 1.6);
        }
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(S.view.x, S.view.y);
    ctx.scale(S.view.k, S.view.k);
    for (var i = 0; i < S.doc.els.length; i++) drawEl(ctx, S.doc.els[i]);
    if (S.draft) drawEl(ctx, S.draft);
    if (window.__geo && window.__geo.drawPending) window.__geo.drawPending(ctx);

    if (S.crop) {
      var cr = S.crop;
      ctx.save();
      ctx.strokeStyle = '#561B9B';
      ctx.lineWidth = 1.6 / S.view.k;
      ctx.setLineDash([7 / S.view.k, 5 / S.view.k]);
      ctx.strokeRect(Math.min(cr.x1, cr.x2), Math.min(cr.y1, cr.y2), Math.abs(cr.x2 - cr.x1), Math.abs(cr.y2 - cr.y1));
      ctx.restore();
    }

    if (S.sel) {
      var selEl = findEl(S.sel);
      if (selEl) {
        var b = elBBox(selEl);
        ctx.save();
        ctx.strokeStyle = '#561B9B';
        ctx.lineWidth = 1.5 / S.view.k;
        ctx.setLineDash([6 / S.view.k, 4 / S.view.k]);
        ctx.strokeRect(b.x - 4 / S.view.k, b.y - 4 / S.view.k, b.w + 8 / S.view.k, b.h + 8 / S.view.k);
        ctx.restore();
      }
    }
    ctx.restore();

    var t = nowMs();
    for (var id in S.cursors) {
      var cur = S.cursors[id];
      if (t - cur.ts > 20000) { delete S.cursors[id]; continue; }
      var sx = cur.x * S.view.k + S.view.x;
      var sy = cur.y * S.view.k + S.view.y;
      var peer = null;
      for (var pi = 0; pi < S.peers.length; pi++) if (S.peers[pi].id === id) peer = S.peers[pi];
      var col = peer ? peer.color : '#888';
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 12, sy + 4);
      ctx.lineTo(sx + 4, sy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 11px Cairo, sans-serif';
      var label = peer ? peer.name : '…';
      var tw = ctx.measureText(label).width;
      ctx.fillRect(sx + 12, sy + 8, tw + 12, 18);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, sx + 18, sy + 21);
      ctx.restore();
    }
  }

  function loop() {
    if (S.dirty) { S.dirty = false; render(); }
    requestAnimationFrame(loop);
  }
  function markDirty() { S.dirty = true; }

  /* ============================================================
     presence
     ============================================================ */
  function initials(name) {
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2);
    return (parts[0][0] || '') + (parts[1][0] || '');
  }
  function renderPresence() {
    presenceEl.innerHTML = '';
    var seen = {}, list = [];
    for (var i = 0; i < S.peers.length; i++) {
      var p = S.peers[i];
      if (seen[p.id]) continue;
      seen[p.id] = 1;
      list.push(p);
    }
    if (!seen[S.me.id]) list.push({ id: S.me.id, name: S.me.name || 'أنا', color: S.me.color });
    for (var j = 0; j < list.length; j++) {
      var pr = list[j];
      var d = document.createElement('div');
      d.className = 'peer' + (pr.id === S.me.id ? ' me' : '');
      d.style.background = pr.color || '#7C3AED';
      d.textContent = initials(pr.name || '؟');
      var tip = document.createElement('span');
      tip.className = 'tip';
      tip.textContent = (pr.name || 'ضيف') + (pr.id === S.me.id ? ' (أنت)' : '');
      d.appendChild(tip);
      presenceEl.appendChild(d);
    }
  }

  /* ============================================================
     text editing
     ============================================================ */
  function openEditor(el, isNew) {
    S.editing = { el: el, isNew: isNew };
    var b = elBBox(el);
    var sx = b.x * S.view.k + S.view.x;
    var sy = b.y * S.view.k + S.view.y;
    var sw = Math.max(150, (b.w || 200) * S.view.k);
    var sh = Math.max(40, (b.h || 40) * S.view.k);
    taWrap.style.left = Math.max(4, sx) + 'px';
    taWrap.style.top = Math.max(4, sy) + 'px';
    ta.style.width = sw + 'px';
    ta.style.height = sh + 'px';
    if (el.type === 'text') {
      ta.style.fontSize = (el.size || 24) * S.view.k + 'px';
      ta.style.color = el.color;
      ta.style.background = 'transparent';
      ta.style.border = '2px dashed #561B9B';
    } else {
      ta.style.fontSize = (el.size || 19) * S.view.k + 'px';
      ta.style.color = '#3A2A10';
      ta.style.background = el.bg || STICKY_BG[0];
      ta.style.border = '2px solid #561B9B';
    }
    ta.style.direction = 'rtl';
    ta.value = el.text || '';
    taWrap.hidden = false;
    setTimeout(function () { ta.focus(); ta.select(); }, 10);
  }

  function commitEditor(cancel) {
    if (!S.editing) return;
    var ed = S.editing;
    S.editing = null;
    var val = ta.value;
    taWrap.hidden = true;
    ta.value = '';
    var el = ed.el;
    if (ed.isNew) {
      if (cancel || !val.trim()) { S.dirty = true; return; }
      el.text = val;
      commitNew(el);
    } else {
      if (cancel) { S.dirty = true; return; }
      var old = el.text;
      if (old !== val) patchEl(el, { text: val }, { text: old }, true);
    }
    S.dirty = true;
    updateEmptyHint();
  }

  ta.addEventListener('blur', function () { commitEditor(false); });
  ta.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); commitEditor(true); }
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEditor(false); }
    e.stopPropagation();
  });

  /* ============================================================
     pointer interaction
     ============================================================ */
  var lastCursorSent = 0;

  function startPan(ev) {
    S.panning = { sx: ev.clientX, sy: ev.clientY, vx: S.view.x, vy: S.view.y };
    canvas.classList.add('panning');
  }

  canvas.addEventListener('pointerdown', function (ev) {
    if (ev.button === 2) return;
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    if (S.editing) commitEditor(false);
    if (ev.button === 1 || S.space) { startPan(ev); return; }

    var p = toWorld(ev.clientX, ev.clientY);
    if (window.__geo && S.mode === 'geo' && window.__geo.down(ev, p)) return;

    var t = S.tool;

    if (t === 'crop') {
      S.crop = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      S.dirty = true;
      return;
    }

    if (t === 'select') {
      if (S.sel) {
        var se = findEl(S.sel);
        if (se && se.type === 'card') {
          var bottom = se.y + se.qh + se.aw;
          if (Math.abs(p.y - bottom) < 16 / S.view.k && p.x > se.x - 10 && p.x < se.x + se.w + 10) {
            S.cardResize = { el: se, startY: p.y, origAw: se.aw };
            return;
          }
        }
      }
      var hit = hitTest(p);
      S.sel = hit ? hit.id : null;
      if (hit) {
        S.drag = { el: hit, start: p, orig: JSON.parse(JSON.stringify(hit)), moved: false };
        canvas.classList.add('moving');
      }
      S.dirty = true;
      return;
    }

    if (t === 'pen' || t === 'marker') {
      S.draft = {
        id: uid(), type: 'stroke', tool: t, color: S.color,
        width: t === 'marker' ? S.width * 3 : S.width,
        points: [[p.x, p.y]]
      };
      sendOps([{ k: 'add', els: [S.draft] }]);
      S.dirty = true;
      return;
    }

    if (t === 'eraser') {
      S.erasing = [];
      var target = hitTest(p);
      if (target) {
        S.erasing.push(target);
        S.doc.els = S.doc.els.filter(function (e) { return e.id !== target.id; });
        S.dirty = true;
      }
      return;
    }

    if (t === 'rect' || t === 'ellipse' || t === 'line' || t === 'arrow') {
      S.draft = { id: uid(), type: 'shape', shape: t, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: S.color, width: S.width };
      S.dirty = true;
      return;
    }

    if (t === 'text') {
      openEditor({ id: uid(), type: 'text', x: p.x, y: p.y, text: '', color: S.color, size: Math.max(16, S.width * 5), w: 200 }, true);
      return;
    }

    if (t === 'sticky') {
      openEditor({ id: uid(), type: 'sticky', x: p.x - 110, y: p.y - 80, w: 220, h: 160, text: '', bg: S.stickyColor, size: 19 }, true);
      return;
    }

    if (t === 'image') {
      document.getElementById('fileInput').click();
      return;
    }
  });

  canvas.addEventListener('pointermove', function (ev) {
    var p = toWorld(ev.clientX, ev.clientY);
    var t = nowMs();

    if (t - lastCursorSent > 90 && S.connected) {
      lastCursorSent = t;
      send({ t: 'cursor', x: p.x, y: p.y });
    }

    if (S.panning) {
      S.view.x = S.panning.vx + (ev.clientX - S.panning.sx);
      S.view.y = S.panning.vy + (ev.clientY - S.panning.sy);
      S.dirty = true;
      return;
    }

    if (S.crop) { S.crop.x2 = p.x; S.crop.y2 = p.y; S.dirty = true; return; }

    if (S.cardResize) {
      var cr2 = S.cardResize;
      cr2.el.aw = Math.max(90, cr2.origAw + (p.y - cr2.startY));
      S.dirty = true;
      return;
    }

    if (S.drag) {
      var dx = p.x - S.drag.start.x, dy = p.y - S.drag.start.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) S.drag.moved = true;
      moveElTo(S.drag.el, S.drag.orig, dx, dy);
      S.dirty = true;
      return;
    }

    if (S.erasing) {
      var target = hitTest(p);
      if (target && S.erasing.indexOf(target) < 0) {
        S.erasing.push(target);
        S.doc.els = S.doc.els.filter(function (e) { return e.id !== target.id; });
        S.dirty = true;
      }
      return;
    }

    if (window.__geo && S.mode === 'geo' && window.__geo.move(ev, p)) return;

    if (S.draft) {
      if (S.draft.type === 'stroke') {
        var pts = S.draft.points;
        var lastP = pts[pts.length - 1];
        if (Math.abs(p.x - lastP[0]) > 1 || Math.abs(p.y - lastP[1]) > 1) {
          pts.push([p.x, p.y]);
          if (t - (S.draft._lastSend || 0) > 70) {
            S.draft._lastSend = t;
            sendOps([{ k: 'upd', id: S.draft.id, patch: { points: pts } }]);
          }
        }
      } else if (S.draft.type === 'shape') {
        S.draft.x2 = p.x;
        S.draft.y2 = p.y;
      }
      S.dirty = true;
    }
  });

  function moveElTo(el, orig, dx, dy) {
    if (EXT.move[el.type]) return EXT.move[el.type](el, orig, dx, dy);
    if (el.type === 'stroke') {
      el.points = orig.points.map(function (pt) { return [pt[0] + dx, pt[1] + dy]; });
    } else if (el.type === 'shape') {
      el.x1 = orig.x1 + dx; el.y1 = orig.y1 + dy;
      el.x2 = orig.x2 + dx; el.y2 = orig.y2 + dy;
    } else {
      el.x = orig.x + dx; el.y = orig.y + dy;
    }
  }

  canvas.addEventListener('pointerup', function (ev) {
    try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
    canvas.classList.remove('panning');
    canvas.classList.remove('moving');

    if (S.panning) { S.panning = null; return; }

    if (S.crop) { finishCrop(); return; }

    if (S.cardResize) {
      var cr3 = S.cardResize;
      S.cardResize = null;
      var newAw = cr3.el.aw;
      patchEl(cr3.el, { aw: newAw }, { aw: cr3.origAw }, true);
      return;
    }

    if (S.drag) {
      var d = S.drag;
      S.drag = null;
      if (d.moved) {
        var fresh = stripInternal(JSON.parse(JSON.stringify(d.el)));
        sendOps([{ k: 'upd', id: d.el.id, patch: fresh }]);
        pushUndo({
          undo: [{ k: 'upd', id: d.el.id, patch: stripInternal(d.orig) }],
          redo: [{ k: 'upd', id: d.el.id, patch: fresh }]
        });
        saveLocal();
      }
      return;
    }

    if (S.erasing) {
      var removed = S.erasing;
      S.erasing = null;
      if (removed.length) {
        var ids = removed.map(function (e) { return e.id; });
        var copies = removed.map(function (e) { return JSON.parse(JSON.stringify(e)); });
        sendOps([{ k: 'del', ids: ids }]);
        pushUndo({ undo: [{ k: 'add', els: copies }], redo: [{ k: 'del', ids: ids }] });
        saveLocal();
        updateEmptyHint();
      }
      return;
    }

    if (window.__geo && S.mode === 'geo' && window.__geo.up(ev)) return;

    if (S.draft) {
      var el = S.draft;
      S.draft = null;
      if (el.type === 'shape') {
        var big = Math.abs(el.x2 - el.x1) > 4 || Math.abs(el.y2 - el.y1) > 4;
        if (!big) { S.dirty = true; return; }
        S.doc.els.push(el);
        sendOps([{ k: 'add', els: [stripInternal(el)] }]);
      } else if (el.type === 'stroke') {
        S.doc.els.push(el);
        sendOps([{ k: 'upd', id: el.id, patch: { points: el.points } }]);
      }
      pushUndo({ undo: [{ k: 'del', ids: [el.id] }], redo: [{ k: 'add', els: [stripInternal(el)] }] });
      saveLocal();
      updateEmptyHint();
      S.dirty = true;
    }
  });

  function finishCrop() {
    var r = S.crop;
    S.crop = null;
    if (!r) return;
    var rect = {
      x: Math.min(r.x1, r.x2), y: Math.min(r.y1, r.y2),
      w: Math.abs(r.x2 - r.x1), h: Math.abs(r.y2 - r.y1)
    };
    if (rect.w < 24 || rect.h < 24) { S.dirty = true; return; }

    var best = null, bestA = 0;
    for (var i = 0; i < S.doc.els.length; i++) {
      var el = S.doc.els[i];
      if (el.type !== 'image') continue;
      var ix = Math.max(rect.x, el.x), iy = Math.max(rect.y, el.y);
      var ax2 = Math.min(rect.x + rect.w, el.x + el.w), ay2 = Math.min(rect.y + rect.h, el.y + el.h);
      var a = Math.max(0, ax2 - ix) * Math.max(0, ay2 - iy);
      if (a > bestA) { bestA = a; best = el; }
    }
    if (!best) { alert('حدّدي المنطقة جوه صفحة PDF أو صورة على البورد'); S.dirty = true; return; }

    var img = getImg(best);
    var nw = (img && img.naturalWidth) || best.w;
    var nh = (img && img.naturalHeight) || best.h;
    var kx = nw / best.w, ky = nh / best.h;
    var sx = Math.max(0, (rect.x - best.x) * kx);
    var sy = Math.max(0, (rect.y - best.y) * ky);
    var sw = Math.min(rect.w * kx, nw - sx);
    var sh = Math.min(rect.h * ky, nh - sy);
    if (sw < 4 || sh < 4) { S.dirty = true; return; }

    var outW = Math.min(1300, Math.round(sw));
    var outH = Math.max(1, Math.round(sh * outW / sw));
    var cv = document.createElement('canvas');
    cv.width = outW; cv.height = outH;
    var c2 = cv.getContext('2d');
    c2.fillStyle = '#FFFFFF';
    c2.fillRect(0, 0, outW, outH);
    try { c2.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH); }
    catch (e) { alert('مش قادر أقص المنطقة. جرّبي تاني.'); return; }

    var w = Math.max(300, Math.min(560, rect.w));
    var qh = w * (sh / sw);
    var b = contentBBox();
    var card = {
      id: uid(), type: 'card',
      x: b ? b.x + b.w + 90 : rect.x,
      y: rect.y,
      w: w, qh: qh, aw: Math.max(210, qh * 0.85),
      src: cv.toDataURL('image/jpeg', 0.86)
    };
    commitNew(card);
    setTool('pen');
    S.sel = card.id;
    S.dirty = true;
  }

  function stripInternal(el) {
    var o = {};
    for (var k in el) if (k.charAt(0) !== '_') o[k] = el[k];
    return o;
  }

  canvas.addEventListener('dblclick', function (ev) {
    var p = toWorld(ev.clientX, ev.clientY);
    if (window.__geo && S.mode === 'geo' && window.__geo.dbl(p)) return;
    var el = hitTest(p);
    if (el && (el.type === 'text' || el.type === 'sticky')) {
      openEditor(el, false);
    }
  });

  canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    if (ev.ctrlKey || ev.metaKey) {
      var r = canvas.getBoundingClientRect();
      zoomAt(ev.clientX - r.left, ev.clientY - r.top, Math.exp(-ev.deltaY * 0.0022));
    } else {
      S.view.x -= ev.deltaX;
      S.view.y -= ev.deltaY;
      S.dirty = true;
    }
  }, { passive: false });

  function zoomAt(mx, my, factor) {
    var k0 = S.view.k;
    var k1 = clamp(k0 * factor, 0.15, 5);
    if (k1 === k0) return;
    var wx = (mx - S.view.x) / k0;
    var wy = (my - S.view.y) / k0;
    S.view.k = k1;
    S.view.x = mx - wx * k1;
    S.view.y = my - wy * k1;
    updateZoomLabel();
    S.dirty = true;
  }

  /* ============================================================
     keyboard
     ============================================================ */
  document.addEventListener('keydown', function (ev) {
    if (S.editing) return;
    var tag = (ev.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;

    if (ev.code === 'Space') { S.space = true; canvas.classList.add('panning'); return; }
    if (ev.key === 'Escape') {
      S.sel = null;
      if (window.__geo && window.__geo.cancel()) { S.dirty = true; return; }
      S.dirty = true;
      return;
    }
    if (ev.key === 'Enter' && window.__geo && window.__geo.finish()) { S.dirty = true; return; }

    var mod = ev.ctrlKey || ev.metaKey;
    if (mod && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) redo(); else undo();
      return;
    }
    if (mod && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); return; }

    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (S.sel) {
        var el = findEl(S.sel);
        if (el) { ev.preventDefault(); deleteEls([el]); }
      }
    }
  });
  document.addEventListener('keyup', function (ev) {
    if (ev.code === 'Space') { S.space = false; canvas.classList.remove('panning'); }
  });

  /* ============================================================
     toolbar
     ============================================================ */
  var toolButtons = document.querySelectorAll('.tool[data-tool]');
  for (var i = 0; i < toolButtons.length; i++) {
    toolButtons[i].addEventListener('click', function () {
      var t = this.getAttribute('data-tool');
      if (t === 'image') { document.getElementById('fileInput').click(); return; }
      setTool(t);
    });
  }

  function setTool(t) {
    S.tool = t;
    S.pending = null;
    for (var i = 0; i < toolButtons.length; i++) {
      toolButtons[i].classList.toggle('active', toolButtons[i].getAttribute('data-tool') === t);
    }
    setCursor();
  }
  function setCursor() {
    var c = 'crosshair';
    if (S.tool === 'select') c = 'default';
    if (S.tool === 'text') c = 'text';
    if (S.mode === 'geo' && S.tool !== 'select' && S.tool !== 'eraser') c = 'crosshair';
    canvas.style.cursor = c;
  }

  var paletteEl = document.getElementById('palette');
  PALETTE.forEach(function (col) {
    var b = document.createElement('button');
    b.className = 'swatch' + (col === S.color ? ' active' : '');
    b.style.background = col;
    b.title = col;
    b.addEventListener('click', function () {
      S.color = col;
      var all = paletteEl.querySelectorAll('.swatch');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
      b.classList.add('active');
      if (S.sel) {
        var el = findEl(S.sel);
        if (el && el.type !== 'image') patchEl(el, { color: col }, { color: el.color }, true);
      }
    });
    paletteEl.appendChild(b);
  });

  var widthsEl = document.getElementById('widths');
  WIDTHS.forEach(function (w) {
    var b = document.createElement('button');
    b.className = 'wbtn' + (w === S.width ? ' active' : '');
    b.title = 'سُمك ' + w;
    var dot = document.createElement('i');
    var d = Math.max(4, Math.min(16, w + 2));
    dot.style.width = d + 'px';
    dot.style.height = d + 'px';
    b.appendChild(dot);
    b.addEventListener('click', function () {
      S.width = w;
      var all = widthsEl.querySelectorAll('.wbtn');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
      b.classList.add('active');
      if (S.sel) {
        var el = findEl(S.sel);
        if (el && el.type !== 'image') patchEl(el, { width: w }, { width: el.width }, true);
      }
    });
    widthsEl.appendChild(b);
  });

  document.getElementById('undoBtn').addEventListener('click', undo);
  document.getElementById('redoBtn').addEventListener('click', redo);

  var zoomLabelEl = document.getElementById('zoomReset');
  function updateZoomLabel() { zoomLabelEl.textContent = Math.round(S.view.k * 100) + '%'; }
  document.getElementById('zoomIn').addEventListener('click', function () {
    zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, 1.2);
  });
  document.getElementById('zoomOut').addEventListener('click', function () {
    zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, 1 / 1.2);
  });
  zoomLabelEl.addEventListener('click', function () {
    S.view = { x: 30, y: 30, k: 1 };
    updateZoomLabel();
    S.dirty = true;
  });

  /* mode switch */
  var modeButtons = document.querySelectorAll('.modeSwitch button');
  for (var mb = 0; mb < modeButtons.length; mb++) {
    modeButtons[mb].addEventListener('click', function () {
      setMode(this.getAttribute('data-mode'));
    });
  }
  function setMode(m) {
    S.mode = m;
    S.pending = null;
    S.sel = null;
    for (var i = 0; i < modeButtons.length; i++) {
      modeButtons[i].classList.toggle('active', modeButtons[i].getAttribute('data-mode') === m);
    }
    document.getElementById('panelBoard').hidden = m !== 'board';
    document.getElementById('panelGeo').hidden = m !== 'geo';
    if (m === 'geo') {
      S.tool = 'select';
      for (var k = 0; k < toolButtons.length; k++) toolButtons[k].classList.remove('active');
      if (window.__geo) window.__geo.activate();
    } else {
      setTool('pen');
    }
    setCursor();
    S.dirty = true;
  }

  /* ============================================================
     share / menu
     ============================================================ */
  var shareModal = document.getElementById('shareModal');
  var menuModal = document.getElementById('menuModal');
  var shareLink = document.getElementById('shareLink');
  var nameInput = document.getElementById('nameInput');

  document.getElementById('shareBtn').addEventListener('click', function () {
    shareLink.value = location.origin + location.pathname + '?room=' + encodeURIComponent(S.room);
    nameInput.value = S.me.name || '';
    shareModal.hidden = false;
    setTimeout(function () { shareLink.select(); }, 50);
  });
  document.getElementById('closeShare').addEventListener('click', function () {
    shareModal.hidden = true;
    var nm = nameInput.value.trim();
    if (nm && nm !== S.me.name) {
      S.me.name = nm;
      try { localStorage.setItem('nmc-name', nm); } catch (e) {}
      send({ t: 'hello', id: S.me.id, name: nm, color: S.me.color });
      renderPresence();
    }
  });
  document.getElementById('copyLink').addEventListener('click', function () {
    shareLink.select();
    var done = function () {
      var b = document.getElementById('copyLink');
      b.textContent = 'اتنسخ ✓';
      setTimeout(function () { b.textContent = 'نسخ'; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareLink.value).then(done, function () { document.execCommand('copy'); done(); });
    } else { document.execCommand('copy'); done(); }
  });

  document.getElementById('menuBtn').addEventListener('click', function () { menuModal.hidden = false; });
  document.getElementById('closeMenu').addEventListener('click', function () { menuModal.hidden = true; });

  document.getElementById('newBoardBtn').addEventListener('click', function () {
    var id = 'b' + Math.random().toString(36).slice(2, 8);
    location.href = location.pathname + '?room=' + id;
  });

  document.getElementById('clearBoard').addEventListener('click', function () {
    if (!confirm('هتفضّي البورد للكل. متأكدة؟')) return;
    var backup = JSON.parse(JSON.stringify(S.doc));
    S.doc.els = [];
    sendOps([{ k: 'clear' }]);
    pushUndo({ undo: [{ k: 'set', doc: backup }], redo: [{ k: 'clear' }] });
    saveLocal();
    menuModal.hidden = true;
    S.dirty = true;
    updateEmptyHint();
  });

  /* ---------- export ---------- */
  function renderToCanvas(scale, filter) {
    var b = contentBBox(filter);
    if (!b) return null;
    var pad = 40;
    var maxPx = 4200;
    var sc = Math.min(scale, maxPx / Math.max(b.w + pad * 2, b.h + pad * 2));
    var cv = document.createElement('canvas');
    cv.width = Math.ceil((b.w + pad * 2) * sc);
    cv.height = Math.ceil((b.h + pad * 2) * sc);
    var c = cv.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, cv.width, cv.height);
    c.setTransform(sc, 0, 0, sc, (-b.x + pad) * sc, (-b.y + pad) * sc);
    for (var i = 0; i < S.doc.els.length; i++) {
      if (filter && !filter(S.doc.els[i])) continue;
      drawEl(c, S.doc.els[i]);
    }
    return cv;
  }

  function download(name, url) {
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 100);
  }

  document.getElementById('exportPng').addEventListener('click', function () {
    var cv = renderToCanvas(2);
    if (!cv) { alert('البورد فاضي'); return; }
    download('nesma-board-' + S.room + '.png', cv.toDataURL('image/png'));
    menuModal.hidden = true;
  });

  document.getElementById('exportGeo').addEventListener('click', function () {
    var isGeo = function (el) { return el.type === 'geo' || el.type === 'measure'; };
    var cv = renderToCanvas(2.5, isGeo);
    if (!cv) { alert('مفيش شكل هندسي على البورد'); return; }
    download('nesma-geometry-' + S.room + '.png', cv.toDataURL('image/png'));
    menuModal.hidden = true;
  });

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  document.getElementById('exportPdf').addEventListener('click', function () {
    var cv = renderToCanvas(2);
    if (!cv) { alert('البورد فاضي'); return; }
    var go = function () {
      try {
        var J = window.jspdf.jsPDF;
        var w = cv.width, h = cv.height;
        var pdf = new J({ orientation: w > h ? 'l' : 'p', unit: 'px', format: [w, h] });
        pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
        pdf.save('nesma-board-' + S.room + '.pdf');
      } catch (e) { alert('التصدير مش متاح دلوقتي. جرّبي PNG.'); }
      menuModal.hidden = true;
    };
    if (window.jspdf) return go();
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(go, function () {
      alert('مش قادر أحمّل أداة PDF. جرّبي PNG.');
    });
  });

  document.getElementById('exportJson').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(S.doc)], { type: 'application/json' });
    download('nesma-board-' + S.room + '.json', URL.createObjectURL(blob));
    menuModal.hidden = true;
  });
  document.getElementById('importJson').addEventListener('click', function () {
    document.getElementById('jsonInput').click();
  });
  document.getElementById('jsonInput').addEventListener('change', function (ev) {
    var f = ev.target.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d.els) throw new Error('bad');
        var backup = JSON.parse(JSON.stringify(S.doc));
        S.doc = d;
        sendOps([{ k: 'set', doc: d }]);
        pushUndo({ undo: [{ k: 'set', doc: backup }], redo: [{ k: 'set', doc: d }] });
        saveLocal();
        S.dirty = true;
        updateEmptyHint();
        menuModal.hidden = true;
      } catch (e) { alert('الملف مش مقروء'); }
    };
    fr.readAsText(f);
    ev.target.value = '';
  });

  /* ============================================================
     image / PDF import
     ============================================================ */
  document.getElementById('fileInput').addEventListener('change', function (ev) {
    var files = Array.prototype.slice.call(ev.target.files || []);
    ev.target.value = '';
    if (!files.length) return;
    files.forEach(function (f) {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') importPDF(f);
      else if (f.type.indexOf('image/') === 0) importImage(f);
      else if (/\.json$/i.test(f.name)) importJsonFile(f);
    });
  });

  function importJsonFile(f) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d.els) throw new Error('bad');
        S.doc = d;
        sendOps([{ k: 'set', doc: d }]);
        saveLocal(); S.dirty = true; updateEmptyHint();
      } catch (e) { alert('الملف مش مقروء'); }
    };
    fr.readAsText(f);
  }

  function placeAt() {
    var b = contentBBox();
    if (!b) return { x: 0, y: 0 };
    return { x: b.x, y: b.y + b.h + 60 };
  }

  function addImageEl(src, w, h, at) {
    var pos = at || placeAt();
    var el = { id: uid(), type: 'image', x: pos.x, y: pos.y, w: w, h: h, src: src, nw: w, nh: h };
    commitNew(el);
    return el;
  }

  function importImage(f) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, MAX_IMG / img.width);
        var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        var src = fr.result;
        if (scale < 1 || src.length > 900000) {
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          src = cv.toDataURL('image/jpeg', 0.8);
        }
        addImageEl(src, w, h);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  }

  function bboxOf(list) {
    var b = null;
    for (var i = 0; i < list.length; i++) {
      var e = elBBox(list[i]);
      if (!b) b = { x: e.x, y: e.y, x2: e.x + e.w, y2: e.y + e.h };
      else {
        b.x = Math.min(b.x, e.x); b.y = Math.min(b.y, e.y);
        b.x2 = Math.max(b.x2, e.x + e.w); b.y2 = Math.max(b.y2, e.y + e.h);
      }
    }
    return b ? { x: b.x, y: b.y, w: b.x2 - b.x, h: b.y2 - b.y } : null;
  }

  function fitToBBox(b, pad, maxK) {
    if (!b) return;
    pad = pad || 70;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    var k = Math.min((w - pad * 2) / Math.max(b.w, 1), (h - pad * 2) / Math.max(b.h, 1), maxK || 1.1);
    k = Math.max(0.12, k);
    S.view.k = k;
    S.view.x = (w - b.w * k) / 2 - b.x * k;
    S.view.y = (h - b.h * k) / 2 - b.y * k;
    updateZoomLabel();
    S.dirty = true;
  }

  function fitView(pad) {
    var b = contentBBox();
    if (!b) return;
    pad = pad || 70;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    var k = Math.min((w - pad * 2) / b.w, (h - pad * 2) / b.h, 1.1);
    k = Math.max(0.12, k);
    S.view.k = k;
    S.view.x = (w - b.w * k) / 2 - b.x * k;
    S.view.y = (h - b.h * k) / 2 - b.y * k;
    updateZoomLabel();
    S.dirty = true;
  }

  function toast(msg, ms) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, ms || 3800);
  }

  function isQuestionMarker(str) {
    var s = String(str).trim();
    if (!s || s.length > 120) return false;
    s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
    if (/^\(?\d{1,2}\)?[\.\)](\s|$)/.test(s)) return true;
    if (/^[Qq]\s*\.?\s*\d{1,2}\b/.test(s)) return true;
    return false;
  }

  function questionRegions(textContent, pageW, pageH, scale) {
    var items = (textContent && textContent.items) || [];
    var lines = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || !it.str || !it.transform) continue;
      var yTop = pageH - (it.transform[5] + (it.height || 10));
      var w = it.width || 0;
      lines.push({ str: it.str, x0: it.transform[4], x1: it.transform[4] + w, y: yTop });
    }
    var marks = [];
    for (var j = 0; j < lines.length; j++) {
      var ln = lines[j];
      if (!isQuestionMarker(ln.str)) continue;
      if (!(ln.x0 < pageW * 0.22 || ln.x0 > pageW * 0.78)) continue;
      marks.push(ln);
    }
    if (marks.length < 2) return [];
    marks.sort(function (a, b) { return a.y - b.y; });
    var uniq = [];
    for (var k = 0; k < marks.length; k++) {
      var last = uniq[uniq.length - 1];
      if (last && Math.abs(marks[k].y - last.y) < 12) continue;
      uniq.push(marks[k]);
    }
    if (uniq.length < 2) return [];

    var out = [];
    for (var m = 0; m < uniq.length; m++) {
      var y0 = Math.max(0, uniq[m].y - 8);
      var y1 = (m + 1 < uniq.length) ? uniq[m + 1].y - 8 : pageH;
      if (y1 - y0 < 26) continue;
      var minX = 1e9, maxX = -1e9;
      for (var n = 0; n < lines.length; n++) {
        var L = lines[n];
        if (L.y < y0 - 4 || L.y > y1 + 2) continue;
        if (!L.str.trim()) continue;
        if (L.x0 < minX) minX = L.x0;
        if (L.x1 > maxX) maxX = L.x1;
      }
      if (maxX < minX) continue;
      out.push({
        x0: Math.max(0, (minX - 8) * scale),
        x1: Math.min(pageW, maxX + 8) * scale,
        y0: y0 * scale,
        y1: y1 * scale
      });
    }
    /* keep the last block from swallowing the rest of the page */
    if (out.length) {
      var hs = out.map(function (r) { return r.y1 - r.y0; }).sort(function (a, b) { return a - b; });
      var med = hs[Math.floor(hs.length / 2)] || 80;
      var cap = Math.max(med * 2.1, 150);
      for (var z = 0; z < out.length; z++) {
        if (out[z].y1 - out[z].y0 > cap) out[z].y1 = out[z].y0 + cap;
      }
    }
    return out;
  }

  function cardFromCanvas(srcCv, sx, sy, sw, sh, pos) {
    sw = Math.max(4, Math.min(sw, srcCv.width - sx));
    sh = Math.max(4, Math.min(sh, srcCv.height - sy));
    var outW = Math.min(1300, Math.round(sw));
    var outH = Math.max(1, Math.round(sh * outW / sw));
    var c = document.createElement('canvas');
    c.width = outW; c.height = outH;
    var cx = c.getContext('2d');
    cx.fillStyle = '#FFFFFF';
    cx.fillRect(0, 0, outW, outH);
    cx.drawImage(srcCv, sx, sy, sw, sh, 0, 0, outW, outH);
    var w = 430;
    var qh = Math.max(24, w * (sh / sw));
    return {
      id: uid(), type: 'card',
      x: pos.x, y: pos.y, w: w, qh: qh,
      aw: 210,
      src: c.toDataURL('image/jpeg', 0.86)
    };
  }

  var pendingSplit = null;

  function askSplit(total) {
    var auto = null;
    try { auto = localStorage.getItem('nmc-autosplit'); } catch (e) {}
    if (auto === '1') { doSplit(); return; }
    if (auto === '0') { return; }
    var modal = document.getElementById('splitModal');
    document.getElementById('splitMsg').textContent =
      'لقيت ' + total + ' سؤال مرقّم في الصفحة. أطلّع كل سؤال كارت لوحده وتحته مساحة فاضية للحل؟';
    modal.hidden = false;
    document.getElementById('splitYes').onclick = function () {
      modal.hidden = true;
      try { localStorage.setItem('nmc-autosplit', '1'); } catch (e) {}
      doSplit();
    };
    document.getElementById('splitNo').onclick = function () {
      modal.hidden = true;
      try { localStorage.setItem('nmc-autosplit', '0'); } catch (e) {}
      pendingSplit = null;
    };
  }

  function doSplit() {
    if (!pendingSplit) return;
    var pages = pendingSplit;
    pendingSplit = null;
    var b = contentBBox();
    var startX = b ? b.x + b.w + 90 : 0;
    var topY = b ? b.y : 0;
    var total = 0;
    for (var t = 0; t < pages.length; t++) total += pages[t].regions.length;
    var cols = total >= 4 ? 2 : 1;
    var colY = [];
    for (var c = 0; c < cols; c++) colY.push(topY);
    var colX = [];
    for (var c2 = 0; c2 < cols; c2++) colX.push(startX + c2 * 660);
    var made = 0;
    var created = [];
    for (var i = 0; i < pages.length; i++) {
      var pg = pages[i];
      for (var j = 0; j < pg.regions.length; j++) {
        var rg = pg.regions[j];
        var col = made % cols;
        var card = cardFromCanvas(pg.cv, rg.x0, rg.y0, rg.x1 - rg.x0, rg.y1 - rg.y0, { x: colX[col], y: colY[col] });
        colY[col] = card.y + card.qh + card.aw + 50;
        S.doc.els.push(card);
        sendOps([{ k: 'add', els: [card] }]);
        created.push(card);
        made++;
      }
    }
    if (made) {
      pushUndo({
        undo: [{ k: 'del', ids: created.map(function (e) { return e.id; }) }],
        redo: []
      });
      saveLocal();
      updateEmptyHint();
      S.dirty = true;
      fitToBBox(bboxOf(created), 50, 1.0);
      toast('تم: ' + made + ' سؤال كارت جاهز. اسحبي أي كارت لتعديله أو تحجيم مساحة الحل من تحت.');
    }
  }

  function importPDF(f) {
    setStatus(S.connected ? 'on' : 'off', 'بفتح الملف…');
    pendingSplit = null;
    import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.min.mjs').then(function (pdfjs) {
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';
      return f.arrayBuffer().then(function (buf) {
        return pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
      });
    }).then(function (pdf) {
      var pages = Math.min(pdf.numPages, 12);
      var start = placeAt();
      var yOff = 0, idx = 0;
      var splitPages = [];
      var noText = 0;
      var step = function () {
        if (idx >= pages) return Promise.resolve();
        idx++;
        return pdf.getPage(idx).then(function (page) {
          var vp1 = page.getViewport({ scale: 1 });
          var scale = Math.min(2.2, 1240 / vp1.width);
          var vp = page.getViewport({ scale: scale });
          var cv = document.createElement('canvas');
          cv.width = Math.round(vp.width);
          cv.height = Math.round(vp.height);
          return page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise.then(function () {
            var pos = { x: start.x, y: start.y + yOff };
            addImageEl(cv.toDataURL('image/jpeg', 0.8), cv.width, cv.height, pos);
            yOff += cv.height + 28;
            return page.getTextContent().then(function (tc) {
              var regions = questionRegions(tc, vp1.width, vp1.height, cv.height / vp1.height);
              if (regions.length >= 2) splitPages.push({ cv: cv, regions: regions });
              else noText++;
              return step();
            }, function () { return step(); });
          });
        });
      };
      return step().then(function () { return { splitPages: splitPages, noText: noText }; });
    }).then(function (res) {
      setStatus(S.connected ? 'on' : 'off', S.connected ? 'متصل' : 'غير متصل');
      var total = res.splitPages.reduce(function (n, p) { return n + p.regions.length; }, 0);
      if (total >= 2) {
        pendingSplit = res.splitPages;
        fitView();
        askSplit(total);
      } else {
        fitView();
        toast('الصفحة دي مش فيها أرقام أسئلة واضحة. استخدمي «قصّ سؤال» لتحديد المنطقة بنفسك.', 5000);
      }
    }).catch(function () {
      alert('مش قادر أفتح الـPDF. جرّبي صورة منه.');
      setStatus(S.connected ? 'on' : 'off', S.connected ? 'متصل' : 'غير متصل');
    });
  }

  /* ============================================================
     misc
     ============================================================ */
  function updateEmptyHint() {
    var welcomed = false;
    try { welcomed = localStorage.getItem('nmc-welcomed') === '1'; } catch (e) {}
    emptyHint.style.display = (S.doc.els.length || welcomed) ? 'none' : 'grid';
  }

  (function welcome() {
    var inp = document.getElementById('welcomeName');
    var btn = document.getElementById('welcomeStart');
    if (inp) inp.value = S.me.name || '';
    function start() {
      var nm = (inp && inp.value || '').trim();
      if (nm) {
        S.me.name = nm;
        try { localStorage.setItem('nmc-name', nm); } catch (e) {}
        send({ t: 'hello', id: S.me.id, name: nm, color: S.me.color });
        renderPresence();
      }
      try { localStorage.setItem('nmc-welcomed', '1'); } catch (e) {}
      emptyHint.style.display = 'none';
    }
    if (btn) btn.addEventListener('click', start);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') start(); });
  })();

  window.addEventListener('resize', markDirty);
  setInterval(function () { S.dirty = true; }, 5000);

  /* ---------- public surface for geo.js ---------- */
  window.NMC = {
    S: S, EXT: EXT, UNIT: UNIT,
    uid: uid, canvas: canvas, ctx: ctx, wrap: wrap,
    send: send, sendOps: sendOps, applyOps: applyOps,
    commitNew: commitNew, patchEl: patchEl, deleteEls: deleteEls,
    pushUndo: pushUndo, findEl: findEl, hitTest: hitTest, hitEl: hitEl,
    elBBox: elBBox, toWorld: toWorld, toScreen: toScreen,
    fontFor: fontFor, roundRect: roundRect, markDirty: markDirty,
    setStatus: setStatus, updateEmptyHint: updateEmptyHint,
    setCursor: setCursor, setTool: setTool, saveLocal: saveLocal,
    stripInternal: stripInternal, renderPresence: renderPresence,
    cardFromCanvas: cardFromCanvas, toast: toast, fitView: fitView, importPDF: importPDF, doSplit: doSplit, askSplit: askSplit
  };

  /* ---------- boot ---------- */
  setTool('pen');
  updateZoomLabel();
  updateEmptyHint();
  renderPresence();
  connect();
  requestAnimationFrame(loop);
})();
