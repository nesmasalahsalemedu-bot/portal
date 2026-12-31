/* ============================================================
   Geometry tools (GeoGebra-lite) for Nesma's Math Corner board
   Plugs into the core through window.NMC.EXT
   ============================================================ */
(function () {
  'use strict';

  if (!window.NMC) { console.error('NMC core missing'); return; }
  var N = window.NMC;
  var S = N.S;
  var EXT = N.EXT;
  var UNIT = N.UNIT;
  var ctx = N.ctx;

  var GEO_COLOR = '#1D4ED8';
  var MEAS_COLOR = '#B42318';

  /* ---------- letters ---------- */
  function letterAt(i) {
    var s = '';
    do { s = String.fromCharCode(65 + (i % 26)) + s; i = Math.floor(i / 26) - 1; } while (i >= 0);
    return s;
  }
  function nextLabelStart() {
    var max = 0;
    for (var i = 0; i < S.doc.els.length; i++) {
      var el = S.doc.els[i];
      if (el.type === 'geo' && el.lbls && el.lbls.length) {
        max = Math.max(max, (el.lbl0 || 0) + el.lbls.length);
      }
    }
    return max;
  }

  /* ---------- snapping ---------- */
  function snapPoint(p) {
    if (!S.snap) return { x: p.x, y: p.y };
    var tol = 14 / S.view.k;
    var best = null, bd = tol;
    for (var i = 0; i < S.doc.els.length; i++) {
      var el = S.doc.els[i];
      if (el.type !== 'geo' || !el.pts) continue;
      for (var j = 0; j < el.pts.length; j++) {
        var q = el.pts[j];
        var d = Math.hypot(q[0] - p.x, q[1] - p.y);
        if (d < bd) { bd = d; best = q; }
      }
      if (el.kind === 'circle' && el.pts[0]) {
        var c = el.pts[0];
        var dc = Math.abs(Math.hypot(p.x - c[0], p.y - c[1]) - (el.r || 0));
        if (dc < bd) { /* keep vertex snap only */ }
      }
    }
    if (best) return { x: best[0], y: best[1] };
    var gx = Math.round(p.x / UNIT) * UNIT;
    var gy = Math.round(p.y / UNIT) * UNIT;
    if (Math.hypot(p.x - gx, p.y - gy) < 12 / S.view.k) return { x: gx, y: gy };
    return { x: p.x, y: p.y };
  }

  /* ---------- geometry math ---------- */
  function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }

  function polyArea(pts) {
    var s = 0;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(s / 2);
  }

  function polyCentroid(pts) {
    var x = 0, y = 0;
    for (var i = 0; i < pts.length; i++) { x += pts[i][0]; y += pts[i][1]; }
    return [x / pts.length, y / pts.length];
  }

  function angleAt(a, v, b) {
    var v1 = [a[0] - v[0], a[1] - v[1]];
    var v2 = [b[0] - v[0], b[1] - v[1]];
    var d = v1[0] * v2[0] + v1[1] * v2[1];
    var m = Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]);
    if (!m) return 0;
    var ang = Math.acos(Math.max(-1, Math.min(1, d / m)));
    return ang;
  }

  function resolveRef(ref) {
    if (!ref) return [0, 0];
    if (ref.id) {
      var el = N.findEl(ref.id);
      if (el && el.pts && el.pts[ref.i]) return el.pts[ref.i];
    }
    return ref.p || [0, 0];
  }

  /* ---------- drawing helpers ---------- */
  function pill(c, text, x, y, color) {
    c.font = '700 13px Cairo, sans-serif';
    var w = c.measureText(text).width + 14;
    var h = 20;
    N.roundRect(c, x - w / 2, y - h / 2, w, h, 7);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y + 0.5);
    c.textAlign = 'start';
    c.textBaseline = 'alphabetic';
  }

  function vertexLabel(c, text, p, centroid) {
    var dx = p[0] - centroid[0], dy = p[1] - centroid[1];
    var len = Math.hypot(dx, dy) || 1;
    var off = 18;
    var lx = p[0] + (dx / len) * off;
    var ly = p[1] + (dy / len) * off;
    c.font = '700 15px Cairo, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,.9)';
    c.strokeText(text, lx, ly);
    c.fillStyle = '#111827';
    c.fillText(text, lx, ly);
    c.textAlign = 'start';
    c.textBaseline = 'alphabetic';
  }

  function drawGeo(c, el) {
    c.strokeStyle = el.color || GEO_COLOR;
    c.lineWidth = el.width || 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    var pts = el.pts || [];
    if (!pts.length) return;

    if (el.kind === 'circle') {
      var ctr = pts[0];
      var r = el.r || 0;
      c.beginPath();
      c.arc(ctr[0], ctr[1], r, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(ctr[0], ctr[1], 3.2, 0, Math.PI * 2);
      c.fillStyle = el.color || GEO_COLOR;
      c.fill();
      if (el.lbls && el.lbls.length) vertexLabel(c, el.lbls[0], ctr, [ctr[0] - 1, ctr[1] - 1]);
      return;
    }

    if (el.kind === 'segment' || el.kind === 'line' || el.kind === 'ray') {
      var a = pts[0], b = pts[1];
      if (!b) return;
      var p1 = a, p2 = b;
      if (el.kind === 'line' || el.kind === 'ray') {
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var len = Math.hypot(dx, dy) || 1;
        var big = 4000;
        if (el.kind === 'line') p1 = [a[0] - (dx / len) * big, a[1] - (dy / len) * big];
        p2 = [b[0] + (dx / len) * big, b[1] + (dy / len) * big];
      }
      c.beginPath();
      c.moveTo(p1[0], p1[1]);
      c.lineTo(p2[0], p2[1]);
      c.stroke();
      if (el.kind !== 'line') {
        c.beginPath();
        c.arc(a[0], a[1], 3, 0, Math.PI * 2);
        c.fillStyle = el.color || GEO_COLOR;
        c.fill();
      }
      if (el.lbls && el.lbls.length) {
        var mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        vertexLabel(c, el.lbls[0], a, mid);
        if (el.lbls[1]) vertexLabel(c, el.lbls[1], b, mid);
      }
      return;
    }

    /* polygons */
    var cen = polyCentroid(pts);
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fillStyle = hexA(el.color || GEO_COLOR, 0.07);
    c.fill();
    c.stroke();
    for (var j = 0; j < pts.length; j++) {
      c.beginPath();
      c.arc(pts[j][0], pts[j][1], 2.8, 0, Math.PI * 2);
      c.fillStyle = el.color || GEO_COLOR;
      c.fill();
      if (el.lbls && el.lbls[j]) vertexLabel(c, el.lbls[j], pts[j], cen);
    }
  }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function drawMeasure(c, el) {
    c.strokeStyle = el.color || MEAS_COLOR;
    c.lineWidth = el.width || 1.6;
    c.fillStyle = el.color || MEAS_COLOR;

    if (el.kind === 'length') {
      var a = resolveRef(el.refs[0]), b = resolveRef(el.refs[1]);
      if (!a || !b) return;
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var off = 20;
      var a2 = [a[0] + nx * off, a[1] + ny * off];
      var b2 = [b[0] + nx * off, b[1] + ny * off];
      c.setLineDash([5, 4]);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(a[0], a[1]); c.lineTo(a2[0], a2[1]);
      c.moveTo(b[0], b[1]); c.lineTo(b2[0], b2[1]);
      c.stroke();
      c.setLineDash([]);
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(a2[0], a2[1]);
      c.lineTo(b2[0], b2[1]);
      c.stroke();
      var mx = (a2[0] + b2[0]) / 2, my = (a2[1] + b2[1]) / 2;
      pill(c, (len / UNIT).toFixed(1), mx, my, el.color || MEAS_COLOR);
      return;
    }

    if (el.kind === 'angle') {
      var p1 = resolveRef(el.refs[0]), v = resolveRef(el.refs[1]), p2 = resolveRef(el.refs[2]);
      if (!p1 || !v || !p2) return;
      var a1 = Math.atan2(p1[1] - v[1], p1[0] - v[0]);
      var a2 = Math.atan2(p2[1] - v[1], p2[0] - v[0]);
      var diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      var r = 36;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(v[0], v[1], r, a1, a1 + diff, diff < 0);
      c.stroke();
      var mid = a1 + diff / 2;
      var lx = v[0] + Math.cos(mid) * (r + 20);
      var ly = v[1] + Math.sin(mid) * (r + 20);
      var deg = Math.abs(diff) * 180 / Math.PI;
      pill(c, deg.toFixed(1) + '°', lx, ly, el.color || MEAS_COLOR);
      return;
    }

    if (el.kind === 'area') {
      var poly = N.findEl(el.refs[0] && el.refs[0].id);
      if (!poly || !poly.pts) return;
      var cen = polyCentroid(poly.pts);
      c.beginPath();
      c.moveTo(poly.pts[0][0], poly.pts[0][1]);
      for (var i = 1; i < poly.pts.length; i++) c.lineTo(poly.pts[i][0], poly.pts[i][1]);
      c.closePath();
      c.fillStyle = hexA(el.color || MEAS_COLOR, 0.09);
      c.fill();
      var area = polyArea(poly.pts) / (UNIT * UNIT);
      pill(c, area.toFixed(1), cen[0], cen[1], el.color || MEAS_COLOR);
      return;
    }
  }

  /* ---------- EXT registration ---------- */
  EXT.draw.geo = drawGeo;
  EXT.draw.measure = drawMeasure;

  EXT.bbox.geo = function (el) {
    var pts = (el.pts || []).slice();
    if (el.kind === 'circle' && pts[0]) {
      var c = pts[0], r = el.r || 0;
      return { x: c[0] - r - 24, y: c[1] - r - 24, w: r * 2 + 48, h: r * 2 + 48 };
    }
    if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    var pad = 26;
    return {
      x: Math.min.apply(null, xs) - pad, y: Math.min.apply(null, ys) - pad,
      w: Math.max.apply(null, xs) - Math.min.apply(null, xs) + pad * 2,
      h: Math.max.apply(null, ys) - Math.min.apply(null, ys) + pad * 2
    };
  };

  EXT.bbox.measure = function (el) {
    var pts = [];
    if (el.kind === 'area') {
      var poly = N.findEl(el.refs[0] && el.refs[0].id);
      if (poly && poly.pts) pts = poly.pts;
    } else {
      for (var i = 0; i < el.refs.length; i++) pts.push(resolveRef(el.refs[i]));
    }
    if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    return {
      x: Math.min.apply(null, xs) - 30, y: Math.min.apply(null, ys) - 30,
      w: Math.max.apply(null, xs) - Math.min.apply(null, xs) + 60,
      h: Math.max.apply(null, ys) - Math.min.apply(null, ys) + 60
    };
  };

  function distToSeg(p, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1];
    var wx = p.x - a[0], wy = p.y - a[1];
    var c1 = vx * wx + vy * wy;
    if (c1 <= 0) return Math.hypot(p.x - a[0], p.y - a[1]);
    var c2 = vx * vx + vy * vy;
    if (c2 <= c1) return Math.hypot(p.x - b[0], p.y - b[1]);
    var t = c1 / c2;
    return Math.hypot(p.x - (a[0] + t * vx), p.y - (a[1] + t * vy));
  }

  EXT.hit.geo = function (el, p) {
    var tol = 10 / S.view.k;
    if (el.kind === 'circle' && el.pts[0]) {
      var d = Math.abs(Math.hypot(p.x - el.pts[0][0], p.y - el.pts[0][1]) - (el.r || 0));
      if (d < tol + (el.width || 3)) return true;
      return Math.hypot(p.x - el.pts[0][0], p.y - el.pts[0][1]) < tol;
    }
    var pts = el.pts || [];
    if (pts.length >= 2) {
      for (var i = 0; i < pts.length - 1; i++) {
        if (distToSeg(p, pts[i], pts[i + 1]) < tol) return true;
      }
      if (pts.length > 2 && distToSeg(p, pts[pts.length - 1], pts[0]) < tol) return true;
      if (pts.length === 2 && el.kind === 'segment' && distToSeg(p, pts[0], pts[1]) < tol) return true;
    }
    for (var j = 0; j < pts.length; j++) {
      if (Math.hypot(p.x - pts[j][0], p.y - pts[j][1]) < tol + 3) return true;
    }
    return false;
  };

  EXT.hit.measure = function (el, p) {
    var b = EXT.bbox.measure(el);
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  };

  EXT.move.geo = function (el, orig, dx, dy) {
    el.pts = orig.pts.map(function (pt) { return [pt[0] + dx, pt[1] + dy]; });
  };
  EXT.move.measure = function () { /* measurements follow their points */ };

  /* ---------- pending shape building ---------- */
  function makeGeo(kind, pts, extra) {
    var start = nextLabelStart();
    var lbls = null;
    if (S.labels && kind !== 'line' && kind !== 'ray') {
      lbls = pts.map(function (_, i) { return letterAt(start + i); });
    } else if (S.labels && (kind === 'line' || kind === 'ray')) {
      lbls = ['A', 'B'];
    }
    var el = {
      id: N.uid(), type: 'geo', kind: kind, pts: pts,
      color: S.color && S.color !== '#FFFFFF' ? S.color : GEO_COLOR,
      width: Math.max(2, S.width),
      lbls: lbls, lbl0: start
    };
    if (extra) for (var k in extra) el[k] = extra[k];
    return el;
  }

  function addShape(kind, pts, extra) {
    var el = makeGeo(kind, pts, extra);
    N.commitNew(el);
    return el;
  }

  function addMeasure(kind, refs) {
    var el = { id: N.uid(), type: 'measure', kind: kind, refs: refs, color: MEAS_COLOR, width: 1.6 };
    N.commitNew(el);
    return el;
  }

  function nearestVertexRef(p) {
    var tol = 14 / S.view.k;
    var best = null, bd = tol;
    for (var i = 0; i < S.doc.els.length; i++) {
      var el = S.doc.els[i];
      if (el.type !== 'geo' || !el.pts) continue;
      for (var j = 0; j < el.pts.length; j++) {
        var d = Math.hypot(el.pts[j][0] - p.x, el.pts[j][1] - p.y);
        if (d < bd) { bd = d; best = { id: el.id, i: j }; }
      }
    }
    return best;
  }

  function refFor(p) {
    var v = nearestVertexRef(p);
    return v || { p: [p.x, p.y] };
  }

  /* ---------- pointer flow ---------- */
  function down(ev, p) {
    var g = S.gtool;
    if (g === 'select' || g === 'eraser') return false;
    var sp = snapPoint(p);
    var P = [sp.x, sp.y];

    if (g === 'segment' || g === 'line' || g === 'ray') {
      if (!S.pending || S.pending.kind !== g) { S.pending = { kind: g, pts: [P], hover: P }; }
      else { S.pending.pts.push(P); finish(); }
      N.markDirty();
      return true;
    }

    if (g === 'triangle') {
      if (!S.pending || S.pending.kind !== 'triangle') S.pending = { kind: 'triangle', pts: [P], hover: P };
      else S.pending.pts.push(P);
      if (S.pending && S.pending.pts.length >= 3) finish();
      N.markDirty();
      return true;
    }

    if (g === 'polygon') {
      if (!S.pending || S.pending.kind !== 'polygon') S.pending = { kind: 'polygon', pts: [P], hover: P };
      else S.pending.pts.push(P);
      N.markDirty();
      return true;
    }

    if (g === 'rect' || g === 'square') {
      S.pending = { kind: g, pts: [P, P], hover: P, drag: true };
      N.markDirty();
      return true;
    }

    if (g === 'circle') {
      S.pending = { kind: 'circle', pts: [P], hover: P, drag: true };
      N.markDirty();
      return true;
    }

    if (g === 'ngon') {
      S.pending = { kind: 'ngon', pts: [P], hover: P, drag: true, r: 0 };
      N.markDirty();
      return true;
    }

    if (g === 'length') {
      if (!S.pending || S.pending.kind !== 'length') S.pending = { kind: 'length', refs: [refFor(p)], hover: P };
      else { S.pending.refs.push(refFor(p)); finish(); }
      N.markDirty();
      return true;
    }

    if (g === 'angle') {
      if (!S.pending || S.pending.kind !== 'angle') S.pending = { kind: 'angle', refs: [refFor(p)], hover: P };
      else {
        S.pending.refs.push(refFor(p));
        if (S.pending.refs.length >= 3) finish();
      }
      N.markDirty();
      return true;
    }

    if (g === 'area') {
      var hit = N.hitTest(p);
      var poly = null;
      for (var i = S.doc.els.length - 1; i >= 0; i--) {
        var el = S.doc.els[i];
        if (el.type === 'geo' && el.kind === 'poly' && N.hitEl(el, p)) { poly = el; break; }
      }
      if (poly) addMeasure('area', [{ id: poly.id }]);
      N.markDirty();
      return true;
    }

    if (g === 'label') {
      var letter = letterAt(nextLabelStart());
      var t = { id: N.uid(), type: 'text', x: P[0], y: P[1], text: letter, color: '#111827', size: 22, w: 40 };
      N.commitNew(t);
      N.markDirty();
      return true;
    }

    return false;
  }

  function move(ev, p) {
    if (!S.pending) return false;
    var sp = snapPoint(p);
    S.pending.hover = [sp.x, sp.y];
    if (S.pending.drag) {
      var a = S.pending.pts[0];
      if (S.pending.kind === 'rect') S.pending.pts = [a, [sp.x, sp.y]];
      else if (S.pending.kind === 'square') {
        var side = Math.max(Math.abs(sp.x - a[0]), Math.abs(sp.y - a[1]));
        S.pending.pts = [a, [a[0] + Math.sign(sp.x - a[0] || 1) * side, a[1] + Math.sign(sp.y - a[1] || 1) * side]];
      } else if (S.pending.kind === 'circle') {
        S.pending.r = Math.hypot(sp.x - a[0], sp.y - a[1]);
      } else if (S.pending.kind === 'ngon') {
        S.pending.r = Math.hypot(sp.x - a[0], sp.y - a[1]);
      }
    }
    N.markDirty();
    return true;
  }

  function up(ev) {
    if (!S.pending || !S.pending.drag) return false;
    var pen = S.pending;
    S.pending = null;
    if (pen.kind === 'rect' || pen.kind === 'square') {
      var a = pen.pts[0], b = pen.pts[1];
      if (Math.abs(b[0] - a[0]) > 6 && Math.abs(b[1] - a[1]) > 6) {
        addShape('poly', [a, [b[0], a[1]], b, [a[0], b[1]]]);
      }
    } else if (pen.kind === 'circle') {
      if ((pen.r || 0) > 6) addShape('circle', [pen.pts[0]], { r: pen.r });
    } else if (pen.kind === 'ngon') {
      var n = Math.max(3, Math.min(12, S.polySides));
      var rad = pen.r || 0;
      if (rad > 10) {
        var ctr = pen.pts[0];
        var vpts = [];
        for (var i = 0; i < n; i++) {
          var ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          vpts.push([ctr[0] + Math.cos(ang) * rad, ctr[1] + Math.sin(ang) * rad]);
        }
        addShape('poly', vpts);
      }
    }
    N.markDirty();
    return true;
  }

  function finish() {
    if (!S.pending) return false;
    var pen = S.pending;
    S.pending = null;
    if (pen.kind === 'segment' || pen.kind === 'line' || pen.kind === 'ray') {
      if (pen.pts.length >= 2) addShape(pen.kind, [pen.pts[0], pen.pts[1]]);
    } else if (pen.kind === 'triangle') {
      if (pen.pts.length >= 3) addShape('poly', pen.pts.slice(0, 3));
    } else if (pen.kind === 'polygon') {
      if (pen.pts.length >= 3) addShape('poly', pen.pts.slice());
    } else if (pen.kind === 'length') {
      if (pen.refs.length >= 2) addMeasure('length', [pen.refs[0], pen.refs[1]]);
    } else if (pen.kind === 'angle') {
      if (pen.refs.length >= 3) addMeasure('angle', [pen.refs[0], pen.refs[1], pen.refs[2]]);
    }
    N.markDirty();
    return true;
  }

  function cancel() {
    if (!S.pending) return false;
    S.pending = null;
    N.markDirty();
    return true;
  }

  function dbl(p) {
    if (!S.pending) return false;
    finish();
    return true;
  }

  /* ---------- preview while building ---------- */
  function drawPending(c) {
    var pen = S.pending;
    if (!pen) return;
    c.save();
    c.strokeStyle = 'rgba(86,27,155,.55)';
    c.lineWidth = 1.6 / S.view.k;
    c.setLineDash([6 / S.view.k, 5 / S.view.k]);
    c.fillStyle = 'rgba(86,27,155,.9)';

    if (pen.pts && pen.pts.length) {
      var pts = pen.pts.slice();
      if (pen.hover) pts = pts.concat([pen.hover]);
      if (pen.kind === 'circle') {
        var ctr = pen.pts[0];
        c.beginPath();
        c.arc(ctr[0], ctr[1], pen.r || 0, 0, Math.PI * 2);
        c.stroke();
      } else if (pen.kind === 'ngon') {
        var cc = pen.pts[0], rr = pen.r || 0;
        var nn = Math.max(3, Math.min(12, S.polySides));
        c.beginPath();
        for (var q = 0; q < nn; q++) {
          var an = -Math.PI / 2 + (q * 2 * Math.PI) / nn;
          var xx = cc[0] + Math.cos(an) * rr, yy = cc[1] + Math.sin(an) * rr;
          if (q === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
        }
        c.closePath();
        c.stroke();
      } else if (pen.kind === 'rect' || pen.kind === 'square' || pen.kind === 'polygon' || pen.kind === 'triangle') {
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
        if (pen.kind !== 'triangle') c.lineTo(pts[0][0], pts[0][1]);
        c.stroke();
      } else if (pen.kind === 'segment' || pen.kind === 'line' || pen.kind === 'ray') {
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        c.lineTo(pts[1][0], pts[1][1]);
        c.stroke();
      }
      for (var j = 0; j < pen.pts.length; j++) {
        c.beginPath();
        c.arc(pen.pts[j][0], pen.pts[j][1], 3.4, 0, Math.PI * 2);
        c.fill();
      }
    }

    if (pen.refs && pen.hover) {
      c.beginPath();
      var last = resolveRef(pen.refs[pen.refs.length - 1]);
      c.moveTo(last[0], last[1]);
      c.lineTo(pen.hover[0], pen.hover[1]);
      c.stroke();
    }
    c.restore();
  }

  /* ---------- toolbar ---------- */
  var gButtons = document.querySelectorAll('.gtool[data-gtool]');

  function setGTool(g) {
    S.gtool = g;
    S.pending = null;
    for (var i = 0; i < gButtons.length; i++) {
      gButtons[i].classList.toggle('active', gButtons[i].getAttribute('data-gtool') === g);
    }
    if (g === 'select' || g === 'eraser') S.tool = g;
    else S.tool = 'geo';
    N.setCursor();
    N.markDirty();
  }

  for (var i = 0; i < gButtons.length; i++) {
    gButtons[i].addEventListener('click', function () {
      setGTool(this.getAttribute('data-gtool'));
    });
  }

  var sidesVal = document.getElementById('sidesVal');
  if (sidesVal) {
    document.getElementById('sidesPlus').addEventListener('click', function () {
      S.polySides = Math.min(12, S.polySides + 1);
      sidesVal.textContent = S.polySides;
    });
    document.getElementById('sidesMinus').addEventListener('click', function () {
      S.polySides = Math.max(3, S.polySides - 1);
      sidesVal.textContent = S.polySides;
    });
  }

  var snapToggle = document.getElementById('snapToggle');
  snapToggle.addEventListener('click', function () {
    S.snap = !S.snap;
    snapToggle.classList.toggle('on', S.snap);
    snapToggle.textContent = S.snap ? 'التصاق بالشبكة' : 'الشبكة مفتوحة';
  });

  var labelToggle = document.getElementById('labelToggle');
  labelToggle.addEventListener('click', function () {
    S.labels = !S.labels;
    labelToggle.classList.toggle('on', S.labels);
    labelToggle.textContent = S.labels ? 'ملصقات الرؤوس' : 'بدون ملصقات';
  });

  /* ---------- public ---------- */
  window.__geo = {
    down: down, move: move, up: up, dbl: dbl,
    finish: finish, cancel: cancel,
    drawPending: drawPending,
    activate: function () { setGTool(S.gtool || 'segment'); },
    setGTool: setGTool
  };
})();
