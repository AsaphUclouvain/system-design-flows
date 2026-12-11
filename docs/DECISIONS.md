# Decisions

Decisions made together on this project: what, why, and what was rejected.

## D1. Walkthrough wires have a minimum length; the diagram zooms and pans instead of squeezing (December 11, 2026)

**What.** Boxes sit on a grid whose gap between boxes never goes below a fixed size (phone 80 px across, 100 px down; tablet 150 / 112; desktop 156 / 112), set in `src/diagram.js`. When the diagram is then wider than its box, it opens zoomed out, but never below a minimum zoom (phone 0.85, tablet 0.7, desktop 0.72), so text stays readable. The rest is reached by panning: drag, horizontal wheel, pinch or ctrl + wheel to zoom, and three buttons under the diagram (zoom out, whole diagram, zoom in). Each step slides the view so the active wire, its two boxes and its label are on screen. A soft fade on an edge shows there is more diagram that way.

**Why.** Columns were the box width divided by the number of columns, so on a phone a wire could be shorter than its label, and the label covered the whole line and its arrowhead (DNS walkthrough, step 1). The target is the clarity of draw-as-code diagrams: long wires, the label beside the line.

**Rejected.** Shrinking the whole diagram to fit (the old way: wires too short, text too small). Free 2D panning (vertical drag would fight page scrolling on a phone; the diagram grows in height instead). A separate full-screen diagram view (one more screen to learn).

## D2. Edge labels sit beside their wire, never on it (December 11, 2026)

**What.** The label of the active step is tried only at offsets beside its wire, at a set gap (7 px) from it, never centred on it. Each spot is scored by what it covers, weighted: the active wire 30, a box 6, another wire 1, plus 6 for each px further from its own wire than needed, so it stays next to the arrow it names. A long label that is crowded also tries two or three lines (never breaking inside a word) and keeps whichever spot scores better.

**Why.** A label sitting on its line hides which way the arrow points. Scoring the distance keeps a label from drifting next to some other wire.

**Rejected.** A background chip on the line (still hides the arrowhead). Labels in a separate list under the diagram (the reader loses which arrow is which).

## D3. One sizing module for the page and the layout lint (December 11, 2026)

**What.** `src/diagram.js` is inlined into the page by `build.py` and required by `geo.js`, so the drawn page and the crossing check use the same box widths and gaps. `wire_check.py` walks every step of every flow at 390, 820 and 1366 px and fails if a label covers its wire, sits on a box, ends up more than 50 px from its wire on screen, a wire is under 36 px on screen, or the page scrolls sideways. `test.py` runs it.

**Why.** The lint had its own copy of the spacing, which would drift the moment one side changed.

**Rejected.** Checking only a few sample flows (the problems were in specific steps of specific flows).
