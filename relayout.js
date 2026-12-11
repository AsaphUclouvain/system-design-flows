// Re-places the boxes of every flow on its grid so that, in both the desktop and the phone view,
// no two wires cross, no wire passes through a box and no two wires leave a box on top of each other.
// Among the layouts with none of those, it prefers: requests flowing left to right (top to bottom on a phone),
// short and straight (horizontal or vertical) wires, and staying close to the original placement.
// Usage: node relayout.js [flow_id ...] [--write]
const fs = require('fs'), path = require('path'); global.window = {};
const dir = __dirname; eval(fs.readFileSync(path.join(dir, 'src/data.js'), 'utf8'));
const files = {};
fs.readdirSync(path.join(dir, 'src/flows')).sort().forEach(fn => { const n0 = window.SD_FLOWS.length; eval(fs.readFileSync(path.join(dir, 'src/flows', fn), 'utf8')); window.SD_FLOWS.slice(n0).forEach(f => files[f.id] = fn); });
const { problems, edgesOf } = require('./geo.js');
const { layersOf } = require('./layers.js');
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), write = process.argv.includes('--write');

// a small seeded PRNG so runs are reproducible
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

function hard(f, pos, c, r) { return problems(f, pos, c, r, 'desktop').length + problems(f, pos, c, r, 'phone').length; }
// lanes the reader expects, which layering alone cannot see: desktop row (phone column) per box
const LANES = {
};
function soft(f, pos, orig, E, c, r) {
  const lane = LANES[f.id] || {};
  // E: the wires directed as requests run (layers.js breaks cycles); a request should step one column forward
  let s = 0;
  for (const e of E) {
    const [ax, ay] = pos[e.a], [bx, by] = pos[e.b], dx = bx - ax, dy = by - ay;
    if (dx < 0) s += 4 * -dx; else if (dx === 0) s += 1.5; else s += 1.2 * (dx - 1);
    s += 0.8 * Math.abs(dy);
    if (dx && dy) s += 0.5;
  }
  for (const id in lane) if (pos[id][1] !== Math.min(lane[id], r - 1)) s += 20;
  const xs = new Set(Object.values(pos).map(p => p[0])), ys = new Set(Object.values(pos).map(p => p[1]));
  s += 2 * (c - xs.size) + 2 * (r - ys.size);   // no empty column or row
  for (const id in orig) s += 0.1 * (Math.abs(pos[id][0] - orig[id][0]) + Math.abs(pos[id][1] - orig[id][1]));
  return s;
}
function anneal(f, c, r, start, orig, iters) {
  const E = layersOf(f).dag, ids = f.nodes.map(n => n.id);
  const cost = p => 100 * hard(f, p, c, r) + soft(f, p, orig, E, c, r);
  let cur = JSON.parse(JSON.stringify(start)), cc = cost(cur), best = cur, bc = cc;
  for (let it = 0; it < iters; it++) {
    const T = 3 * Math.pow(0.002, it / iters);
    const nxt = JSON.parse(JSON.stringify(cur));
    const id = ids[Math.floor(rnd() * ids.length)];
    const cell = [Math.floor(rnd() * c), Math.floor(rnd() * r)];
    const other = ids.find(k => nxt[k][0] === cell[0] && nxt[k][1] === cell[1]);
    if (other) nxt[other] = nxt[id];
    nxt[id] = cell;
    const nc = cost(nxt);
    if (nc <= cc || rnd() < Math.exp((cc - nc) / T)) { cur = nxt; cc = nc; if (cc < bc) { best = cur; bc = cc; } }
  }
  return { pos: best, cost: bc, hard: hard(f, best, c, r) };
}
function randomStart(f, c, r) {
  const cells = []; for (let x = 0; x < c; x++) for (let y = 0; y < r; y++) cells.push([x, y]);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const p = {}; f.nodes.forEach((n, i) => p[n.id] = cells[i]); return p;
}
function solve(f) {
  const orig = {}; f.nodes.forEach(n => orig[n.id] = [n.x, n.y]);
  const C0 = f.grid.cols, R0 = f.grid.rows;
  // grids tried in order: as written, one more column, one more row (a phone shows columns as rows)
  const grids = [[C0, R0], [C0 + 1, R0], [C0, R0 + 1], [C0 + 1, R0 + 1]].filter(([c, r]) => c <= 6 && r <= 4 && c * r >= f.nodes.length);
  let pick = null;
  for (const [c, r] of grids) {
    let best = null;
    const starts = [orig].concat(Array.from({ length: 7 }, () => randomStart(f, c, r)));
    for (const st of starts) {
      const ok = Object.values(st).every(([x, y]) => x < c && y < r);
      const res = anneal(f, c, r, ok ? st : randomStart(f, c, r), orig, 6000);
      if (!best || res.cost < best.cost) best = res;
    }
    // a bigger grid has to earn its place: each extra column or row costs 1.5
    const score = best.cost + 1.5 * (c - C0 + r - R0);
    if (best.hard === 0 && (!pick || score < pick.score)) pick = { c, r, score, ...best };
  }
  return pick;
}
// writes the new x, y of every node and the grid into the flow's file, inside that flow's own flow({ ... }) call
function save(f, c, r, pos) {
  const fp = path.join(dir, 'src/flows', files[f.id]); let t = fs.readFileSync(fp, 'utf8');
  const s0 = t.indexOf("id: '" + f.id + "'"); let s1 = t.indexOf('flow({', s0); if (s1 < 0) s1 = t.length;
  let part = t.slice(s0, s1);
  part = part.replace(/grid: \{ cols: \d+, rows: \d+ \}/, 'grid: { cols: ' + c + ', rows: ' + r + ' }');
  for (const n of f.nodes) {
    const re = new RegExp("(\\{ id: '" + n.id + "',[^\\n]*?)x: \\d+, y: \\d+");
    if (!re.test(part)) throw new Error(f.id + ' node ' + n.id + ' not found');
    part = part.replace(re, '$1x: ' + pos[n.id][0] + ', y: ' + pos[n.id][1]);
  }
  fs.writeFileSync(fp, t.slice(0, s0) + part + t.slice(s1));
}
let changed = 0, failed = [];
for (const f of window.SD_FLOWS) {
  if (args.length && !args.includes(f.id)) continue;
  if (f.layoutLocked) continue; // placed and routed by hand
  const orig = {}; f.nodes.forEach(n => orig[n.id] = [n.x, n.y]);
  const before = hard(f, orig, f.grid.cols, f.grid.rows);
  if (!before && !process.argv.includes('--all')) continue;
  const res = solve(f);
  if (!res) { failed.push(f.id); console.log('NO CLEAN LAYOUT', f.id, 'problems before', before); continue; }
  changed++;
  console.log(f.id.padEnd(32), 'problems', before, '-> 0', f.grid.cols + 'x' + f.grid.rows, '->', res.c + 'x' + res.r);
  if (write) save(f, res.c, res.r, res.pos);
}
console.log(changed, 'flows re-laid out', failed.length ? ', no clean layout for: ' + failed.join(' ') : '');
