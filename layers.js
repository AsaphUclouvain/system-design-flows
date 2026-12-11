// Layers of a flow, like draw-as-code and other layered (Sugiyama) layouts:
// a box sits one layer after the box that calls it, so requests always run forward.
const { edgesOf } = require('./geo.js');
function layersOf(f) {
  const E = edgesOf(f), ids = f.nodes.map(n => n.id);
  // keep a wire's direction only if it does not close a cycle (first steps win)
  const out = {}; ids.forEach(i => out[i] = []);
  const reach = (a, b) => { const st = [a], seen = new Set(); while (st.length) { const x = st.pop(); if (x === b) return true; if (seen.has(x)) continue; seen.add(x); st.push(...out[x]); } return false; };
  const dag = [];
  E.forEach(e => { if (reach(e.b, e.a)) { out[e.b].push(e.a); dag.push({ a: e.b, b: e.a }); } else { out[e.a].push(e.b); dag.push(e); } });
  const L = {}; ids.forEach(i => L[i] = 0);
  for (let k = 0; k < ids.length; k++) dag.forEach(e => { if (L[e.b] < L[e.a] + 1) L[e.b] = L[e.a] + 1; });
  // pull sinks as far forward as their callers allow is not wanted; pull sources down next to what they call
  for (let k = 0; k < ids.length; k++) ids.forEach(i => { const succ = dag.filter(e => e.a === i).map(e => L[e.b]); const pred = dag.filter(e => e.b === i); if (!pred.length && succ.length) L[i] = Math.max(L[i], Math.min(...succ) - 1); });
  return { L, dag };
}
module.exports = { layersOf };
if (require.main === module) {
  const fs = require('fs'), path = require('path'); global.window = {};
  eval(fs.readFileSync(path.join(__dirname, 'src/data.js'), 'utf8'));
  fs.readdirSync(path.join(__dirname, 'src/flows')).sort().forEach(f => eval(fs.readFileSync(path.join(__dirname, 'src/flows', f), 'utf8')));
  const hist = {};
  for (const f of window.SD_FLOWS) {
    const { L } = layersOf(f); const n = Math.max(...Object.values(L)) + 1; const w = Math.max(...Array.from({ length: n }, (_, k) => Object.values(L).filter(v => v === k).length));
    const key = n + ' layers, widest ' + w; hist[key] = (hist[key] || 0) + 1;
    if (process.argv.includes('-v')) console.log(f.id.padEnd(32), f.grid.cols + 'x' + f.grid.rows, key);
  }
  console.log(hist);
}
