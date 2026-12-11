"""Walk every step of every flow at phone, tablet and desktop widths and check
the walkthrough diagram: the active label never covers its wire or arrowhead,
no label sits on a box, every wire is long enough to read on screen, the page
never scrolls sideways, and nothing throws.
Usage: python3 wire_check.py [flow_id ...]"""
import asyncio, sys, pathlib, json
from playwright.async_api import async_playwright

WIDTHS = [(390, 844), (820, 1180), (1366, 900)]
MIN_WIRE_PX = 36   # shortest visible stretch of wire on screen, after zoom
FAR_PX = 50        # on screen: a label further than this from its wire reads as someone else's

CHECK = r"""
(i) => {
  const A = SD_APP; A.go(i);
  const S = A.state(), { L, V, edgeGeom } = A.diagram();
  const f = S.f, s = f.steps[i], cv = document.getElementById('cv'), out = [];
  const rectOf = el => { const l = parseFloat(el.style.left), t = parseFloat(el.style.top), w = el.offsetWidth, h = el.offsetHeight; return [l - w / 2, t - h / 2, l + w / 2, t + h / 2]; };
  const hit = (r, x, y, m) => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m;
  const inter = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
  const nodes = Object.entries(L.P).map(([id, p]) => [id, [p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2]]);
  // every distinct wire is long enough on screen
  new Set(f.steps.filter(x => x.from !== x.to).map(x => x.from + '>' + x.to)).forEach(k => {
    const [a, b] = k.split('>'), g = edgeGeom(a, b, 0), len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1) * V.z;
    if (len < MIN) out.push('short wire ' + k + ' ' + len.toFixed(0) + 'px');
  });
  const lab = cv.querySelector('.sd-wlabel');
  if (lab && s.from !== s.to) {
    const r = rectOf(lab), g = [...document.querySelectorAll('#wires line.active')][0];
    const x1 = +g.getAttribute('x1'), y1 = +g.getAttribute('y1'), x2 = +g.getAttribute('x2'), y2 = +g.getAttribute('y2');
    for (let k = 0; k <= 40; k++) { const x = x1 + (x2 - x1) * k / 40, y = y1 + (y2 - y1) * k / 40; if (hit(r, x, y, 1)) { out.push('label covers its wire'); break; } }
    // nearest gap between the label's box and its wire
    let near = 1e9; for (let k = 0; k <= 40; k++) { const x = x1 + (x2 - x1) * k / 40, y = y1 + (y2 - y1) * k / 40;
      near = Math.min(near, Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]))); }
    near *= V.z;  // on screen
    if (near > FAR) out.push('label far from its wire ' + near.toFixed(0) + 'px');
    if (r[0] < -1 || r[1] < -1 || r[2] > L.W + 1 || r[3] > L.H + 1) out.push('label outside canvas');
    nodes.forEach(([id, n]) => { if (inter(r, n)) out.push('label on box ' + id); });
    if (lab.scrollWidth > lab.clientWidth + 2) out.push('label text cut: ' + lab.textContent.slice(0, 40));
  }
  cv.querySelectorAll('.sd-altlabel,.sd-pbadge').forEach(el => { const r = rectOf(el); nodes.forEach(([id, n]) => { if (inter(r, n)) out.push(el.className + ' on box ' + id); }); });
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
  return out;
}
""".replace('MIN', str(MIN_WIRE_PX)).replace('FAR', str(FAR_PX))

async def main():
    url = pathlib.Path('dist/system-design-flows.html').resolve().as_uri()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        total, bad, steps = {}, {}, 0
        for w, h in WIDTHS:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(url); await pg.wait_for_timeout(400)
            ids = sys.argv[1:] or await pg.evaluate('SD_APP.flows.map(f => f.id)')
            for fid in ids:
                await pg.goto(url + '#/flow/' + fid + '/1'); await pg.wait_for_timeout(250)
                n = await pg.evaluate('SD_APP.state().f.steps.length')
                for i in range(n):
                    steps += 1
                    for msg in await pg.evaluate(CHECK, i):
                        kind = (msg.split(' on box ')[0] + ' on box' if ' on box ' in msg else
                                'short wire' if msg.startswith('short wire') else
                                'label far from its wire' if 'far from' in msg else msg.split(':')[0])
                        bad.setdefault(kind, []).append(f'{w} {fid} #{i+1}: {msg}')
            if errs: bad.setdefault('js error', []).extend(f'{w}: {e}' for e in errs)
            await pg.close()
        await b.close()
    pathlib.Path('/tmp/wire_check.json').write_text(json.dumps(bad, indent=1))  # every finding, not just the first few
    print('checked', steps, 'steps')
    for k, v in bad.items():
        print(f'{len(v):5d}  {k}'); [print('       ', x) for x in v[:6]]
    if not bad: print('all clear')
    sys.exit(1 if bad else 0)
asyncio.run(main())
