// Diagram geometry shared by the layout optimiser and the layout lint.
// A flow's nodes sit on grid cells; wires are straight lines between box borders.
// Two views are checked: desktop (cols x rows as written) and phone (transposed when cols > rows),
// with box sizes close to what app.js draws (measured in the browser by layout_check.py).
const VIEWS = {
  desktop: { W: 846, rowH: 134, nwFrac: 0.66, nwMax: 158, nh: 86, narrow: false },
  phone: { W: 344, rowH: 108, nwFrac: 0.78, nwMax: 100, nh: 68, narrow: true }
};
function edgesOf(f) {
  const m = new Map();
  f.steps.forEach(s => {
    if (s.from === s.to) return;
    const k = [s.from, s.to].sort().join('|');
    if (!m.has(k)) m.set(k, { a: s.reply ? s.to : s.from, b: s.reply ? s.from : s.to });
  });
  return [...m.values()];
}
function geom(pos, cols, rows, view) {
  const V = VIEWS[view], narrow = V.narrow && cols > rows;
  const C = narrow ? rows : cols;
  const colW = V.W / C, nw = Math.max(70, Math.min(V.nwMax, colW * V.nwFrac));
  const P = {};
  for (const id in pos) { const [x, y] = pos[id]; const gx = narrow ? y : x, gy = narrow ? x : y; P[id] = { x: (gx + .5) * colW, y: (gy + .5) * V.rowH, w: nw, h: V.nh }; }
  return P;
}
function clipSeg(A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  const c = (P, tx, ty) => { const s = Math.min((P.w / 2 + 7) / Math.abs(tx || 1e-9), (P.h / 2 + 7) / Math.abs(ty || 1e-9)); return [P.x + tx * s, P.y + ty * s]; };
  return [...c(A, dx, dy), ...c(B, -dx, -dy)];
}
function segX(p, q) {
  const o = (ax, ay, bx, by, cx, cy) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  const [a, b, c, d] = [[p[0], p[1]], [p[2], p[3]], [q[0], q[1]], [q[2], q[3]]];
  const o1 = o(...a, ...b, ...c), o2 = o(...a, ...b, ...d), o3 = o(...c, ...d, ...a), o4 = o(...c, ...d, ...b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}
function segRect(s, r, pad) {
  // Liang-Barsky: does segment s cross rectangle r (centre x,y, size w,h) grown by pad?
  const x0 = r.x - r.w / 2 - pad, x1 = r.x + r.w / 2 + pad, y0 = r.y - r.h / 2 - pad, y1 = r.y + r.h / 2 + pad;
  let t0 = 0, t1 = 1; const dx = s[2] - s[0], dy = s[3] - s[1];
  for (const [p, q] of [[-dx, s[0] - x0], [dx, x1 - s[0]], [-dy, s[1] - y0], [dy, y1 - s[1]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}
// angle between two wires that leave the same box: under ~12 degrees they read as one line
function tooClose(A, B, C) { const a1 = Math.atan2(B.y - A.y, B.x - A.x), a2 = Math.atan2(C.y - A.y, C.x - A.x); let d = Math.abs(a1 - a2); if (d > Math.PI) d = 2 * Math.PI - d; return d < 0.21; }
function problems(f, pos, cols, rows, view) {
  const P = geom(pos, cols, rows, view), E = edgesOf(f), out = [];
  const segs = E.map(e => clipSeg(P[e.a], P[e.b]));
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const shared = [E[i].a, E[i].b].filter(x => x === E[j].a || x === E[j].b);
    if (shared.length) { const s = shared[0], o1 = E[i].a === s ? E[i].b : E[i].a, o2 = E[j].a === s ? E[j].b : E[j].a; if (tooClose(P[s], P[o1], P[o2])) out.push(['merge', E[i], E[j]]); continue; }
    if (segX(segs[i], segs[j])) out.push(['cross', E[i], E[j]]);
  }
  E.forEach((e, i) => { for (const id in P) if (id !== e.a && id !== e.b && segRect(segs[i], P[id], 4)) out.push(['through', e, id]); });
  return out;
}
module.exports = { VIEWS, edgesOf, geom, problems, clipSeg };
