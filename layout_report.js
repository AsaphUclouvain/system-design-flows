// Prints, for every flow, the wire crossings, wires through boxes and merged wires in both views.
const fs = require('fs'), path = require('path'); global.window = {};
const dir = __dirname; eval(fs.readFileSync(path.join(dir, 'src/data.js'), 'utf8'));
fs.readdirSync(path.join(dir, 'src/flows')).sort().forEach(f => eval(fs.readFileSync(path.join(dir, 'src/flows', f), 'utf8')));
const { problems, edgesOf } = require('./geo.js');
let total = 0, bad = 0;
for (const f of window.SD_FLOWS) {
  const pos = {}; f.nodes.forEach(n => pos[n.id] = [n.x, n.y]);
  const r = {}; let n = 0;
  for (const v of ['desktop', 'phone']) { const p = problems(f, pos, f.grid.cols, f.grid.rows, v); r[v] = p; n += p.length; }
  total += n; if (n) bad++;
  if (n || process.argv.includes('-a')) {
    const c = v => ['cross', 'through', 'merge'].map(k => r[v].filter(x => x[0] === k).length).join('/');
    console.log(f.id.padEnd(34), f.grid.cols + 'x' + f.grid.rows, f.nodes.length + 'n', edgesOf(f).length + 'e', 'desktop c/t/m', c('desktop'), ' phone c/t/m', c('phone'));
    if (process.argv.includes('-v')) for (const v of ['desktop', 'phone']) r[v].forEach(x => console.log('   ', v, x[0], JSON.stringify(x.slice(1).map(e => typeof e === 'string' ? e : e.a + '-' + e.b))));
  }
}
console.log(window.SD_FLOWS.length, 'flows,', bad, 'with problems,', total, 'problems');
process.exit(bad ? 1 : 0);
