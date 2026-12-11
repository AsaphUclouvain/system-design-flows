/* =====================================================================
   DIAGRAM SIZING
   One place for the walkthrough diagram's spacing. app.js draws with it,
   geo.js (the layout lint) models the same boxes with it.
   Wires get a fixed minimum length instead of being squeezed into the
   box: when the diagram is wider than the box, it starts zoomed out and
   can be panned and zoomed (buttons, drag, pinch, ctrl + wheel).
   ===================================================================== */
(function (root) {
  var DIAGRAM = {
    phoneBelow: 560,     // box width under which the phone layout applies (wide grids turn tall)
    wideAbove: 1000,     // box width over which the desktop box size applies
    nodeW: { phone: 100, tablet: 132, desktop: 144 },
    // empty space between two boxes, so a wire is long enough to show its
    // arrow with the label beside it rather than on top of it
    gap: { phone: { x: 80, y: 100 }, tablet: { x: 150, y: 112 }, desktop: { x: 156, y: 112 } },
    // the first view never shrinks the diagram below this, so text stays readable; pan to see the rest
    minZoom: { phone: 0.85, tablet: 0.7, desktop: 0.72 },
    maxZoom: 1.8,
    zoomStep: 1.25
  };
  function viewOf(W) { return W < DIAGRAM.phoneBelow ? 'phone' : (W > DIAGRAM.wideAbove ? 'desktop' : 'tablet'); }
  // W: box width in px, cols/rows: grid as drawn (already transposed), nodeH: tallest box in px
  function cells(W, cols, rows, nodeH) {
    var v = viewOf(W), nw = DIAGRAM.nodeW[v], g = DIAGRAM.gap[v];
    var colW = Math.max(W / cols, nw + g.x), rowH = nodeH + g.y;
    return { view: v, nw: nw, minZoom: DIAGRAM.minZoom[v], colW: colW, rowH: rowH, W: cols * colW, H: rows * rowH };
  }
  // wide grids are drawn transposed on a phone so they read top to bottom
  function transposed(W, grid) { return W < DIAGRAM.phoneBelow && grid.cols > grid.rows; }
  var api = { DIAGRAM: DIAGRAM, viewOf: viewOf, cells: cells, transposed: transposed };
  root.SD_DIAGRAM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
