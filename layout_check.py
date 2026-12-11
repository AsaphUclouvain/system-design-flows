"""Browser check of every diagram as drawn: wires that cross, wires that pass through a box,
and wires leaving one box so close together they read as one line.
Measures the real <line> elements and box rectangles at desktop (1366 px) and phone (390 px).
Usage: python3 layout_check.py [flow_id ...] [--shots]   exit 1 if any problem."""
import asyncio, json, sys, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).parent
HTML = (ROOT / 'dist' / 'system-design-flows.html').resolve()
SHOTS = ROOT / 'shots' / 'layout'; SHOTS.mkdir(parents=True, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
shots = '--shots' in sys.argv

JS = r"""
() => {
  const cv = document.querySelector('#cv'), o = cv.getBoundingClientRect();
  // canvas px, like the <line> coordinates (the canvas is drawn zoomed, so screen rects are scaled)
  const z = o.width / cv.offsetWidth;
  const boxes = [...cv.querySelectorAll('.sd-node')].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.node, x0: (r.left - o.left) / z, y0: (r.top - o.top) / z, x1: (r.right - o.left) / z, y1: (r.bottom - o.top) / z }; });
  const lines = [...cv.querySelectorAll('line.sd-wire:not(.active):not(.alt)')].map(l => ['x1','y1','x2','y2'].map(k => +l.getAttribute(k)));
  const near = (b, x, y) => x > b.x0 - 12 && x < b.x1 + 12 && y > b.y0 - 12 && y < b.y1 + 12;
  const dist = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
  const nearest = (x, y) => { let best = null, bd = 1e9; boxes.forEach(b => { const d = dist(b, x, y); if (d < bd) { bd = d; best = b; } }); return bd < 14 ? best : null; };
  const ends = lines.map(s => [nearest(s[0], s[1]), nearest(s[2], s[3])].map(b => b && b.id));
  const or = (ax, ay, bx, by, cx, cy) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  const cross = (p, q) => or(p[0],p[1],p[2],p[3],q[0],q[1]) * or(p[0],p[1],p[2],p[3],q[2],q[3]) < 0 && or(q[0],q[1],q[2],q[3],p[0],p[1]) * or(q[0],q[1],q[2],q[3],p[2],p[3]) < 0;
  const hit = (s, b) => { let t0 = 0, t1 = 1; const dx = s[2]-s[0], dy = s[3]-s[1];
    for (const [p, q] of [[-dx, s[0]-(b.x0-3)], [dx, (b.x1+3)-s[0]], [-dy, s[1]-(b.y0-3)], [dy, (b.y1+3)-s[1]]]) { if (p === 0) { if (q < 0) return false; continue; } const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    return t1 - t0 > 1e-6; };
  const out = [];
  const cx = id => { const b = boxes.find(q => q.id === id); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const sh = ends[i].filter(x => x && ends[j].includes(x));
    if (sh.length >= 2) continue;
    if (ends[i].includes(undefined) || ends[j].includes(undefined)) continue; // the two directions of one pair, drawn 5 px apart
    if (sh.length) { const s = cx(sh[0]), a = cx(ends[i].find(x => x !== sh[0])), b = cx(ends[j].find(x => x !== sh[0]));
      let d = Math.abs(Math.atan2(a[1]-s[1], a[0]-s[0]) - Math.atan2(b[1]-s[1], b[0]-s[0])); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d < 0.21) out.push('merge ' + ends[i].join('-') + ' / ' + ends[j].join('-')); continue; }
    if (cross(lines[i], lines[j])) out.push('cross ' + ends[i].join('-') + ' x ' + ends[j].join('-'));
  }
  lines.forEach((s, i) => boxes.forEach(b => { if (!ends[i].includes(b.id) && hit(s, b)) out.push('through ' + ends[i].join('-') + ' over ' + b.id); }));
  if (ends.some(e => !e[0] || !e[1])) out.push('wire end not at a box');
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => { if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) out.push('boxes overlap ' + a.id + ' ' + b.id); }));
  if (boxes.some(b => b.x0 < -1 || b.x1 > cv.offsetWidth + 1)) out.push('box outside its canvas');
  return { out, n: lines.length };
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        bad = 0; total = 0; errs = []
        for W, H, name in [(1366, 900, 'desktop'), (390, 844, 'phone')]:
            pg = await b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1 if W > 500 else 2)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(HTML.as_uri() + '#/')
            ids = args or await pg.evaluate('window.SD_FLOWS.map(f => f.id)')
            for fid in ids:
                await pg.goto(HTML.as_uri() + '#/flow/' + fid + '/1'); await pg.wait_for_timeout(120)
                try: r = await pg.evaluate(JS)
                except Exception as e: r = {'out': ['check failed: ' + str(e)[:120]]}
                total += 1
                if r['out']:
                    bad += 1; print(name.ljust(8), fid.ljust(32), len(r['out']), 'problems:', '; '.join(r['out']))
                if shots:
                    el = await pg.query_selector('.sd-stage'); await el.screenshot(path=str(SHOTS / (fid + '_' + name + '.png')))
            await pg.close()
        await b.close()
        print(total, 'diagrams checked,', bad, 'with problems;', len(errs), 'page errors', errs[:3])
        sys.exit(1 if bad or errs else 0)
asyncio.run(main())
