# System Design Flows

An interactive explorer of system design flows. Open a flow, press play, and follow each request through the architecture: which component it reaches, the payload and its fields, the code for that step (Next.js / TypeScript on the client, FastAPI / Python on the server, PostgreSQL and Redis where they fit), and what happens when the step fails.

Live site: https://asaphuclouvain.github.io/system-design-flows/

## Flows (33)

**Messaging & events**

- Notification system, end to end
- Event-driven pipeline with Kafka
- Webhook delivery platform
- Job scheduler and distributed cron
- Transactional email delivery

**Identity & security**

- Sign in with Google (OAuth 2.0 + OIDC with PKCE)
- Access tokens, refresh rotation and logout
- Distributed rate limiter

**Real-time**

- Real-time chat (WebSocket)
- Ride matching with geo indexing
- Collaborative editing (CRDT document sync)

**Product systems**

- URL shortener
- News feed with hybrid fan-out
- Large file upload (presigned multipart)
- Video transcoding and adaptive streaming
- Real-time game leaderboard

**Search & discovery**

- Search autocomplete (typeahead)
- Full-text search with Elasticsearch
- Nearby places search (PostGIS, Yelp-style)
- Web crawler and search indexing pipeline

**Commerce & money**

- Card payment checkout
- Distributed transaction: order saga with compensation
- Ticket sale: waiting room, seat holds and checkout

**Infrastructure foundations**

- Distributed cache (Redis cache-aside with invalidation)
- CDN: edge caching, origin shield and purge
- Load balancing, health checks and service discovery
- API gateway and backend for frontend
- Distributed ID generation (Snowflake-style)
- Feature flags and gradual rollout
- Multi-region replication and failover

**Data at scale**

- Metrics, logs and traces pipeline
- Real-time analytics: clickstream to live dashboard
- Distributed key-value store (Dynamo-style)

**Databases & replication** (new)

- Distributed lock with a lease and fencing tokens

The list above is a sample; the home page lists all 91 flows.

## Sources

Each flow ends with References: the primary sources (RFCs, vendor docs, papers) it was checked against, and, under Books, the textbook chapter where the idea is taught (Kleppmann's *Designing Data-Intensive Applications*, Xu's *System Design Interview* volumes 1 and 2, Tanenbaum & Wetherall's *Computer Networks*, Hohpe & Woolf, the Google SRE book). The book chapters live in `src/books.js`.


## Run it

Open `dist/system-design-flows.html` in a browser. It is one self-contained file with no server needed.

## Build

```
python3 build.py
```

This inlines `src/template.html`, `src/app.css`, `src/data.js`, `src/glossary.js`, every file in `src/flows/`, `src/books.js` and `src/app.js` into `dist/system-design-flows.html`.

## Add or edit a flow

Each flow is one file in `src/flows/` that pushes a plain data object (nodes, steps, payloads, code, failure notes) onto `window.SD_FLOWS`. Copy an existing flow, change it, then rebuild.

## Test

```
pip install playwright && playwright install chromium
python3 test.py            # data checks and browser tests for every flow
python3 test.py <flow_id> --shots   # one flow, with screenshots in shots/
```

See `REQUIREMENTS.md` for the requirements and the design notes.

## Diagram layout rule

No wire may cross another wire, pass through a box, or leave a box on top of another wire, at desktop or phone width.
- `node layout_report.js` checks every flow against a geometry model of both views.
- `python3 layout_check.py [--shots]` measures the drawn wires and boxes in Chromium at 1366 px and 390 px.
- `node relayout.js [flow_id] --write` re-places the boxes of a flow that breaks the rule: requests run left to right, wires stay short and straight. A flow marked `layoutLocked: true` was placed by hand and is skipped.

Wires are long enough to read, and labels sit beside their wire, never on it.
- `src/diagram.js` holds the box widths and the minimum gap between boxes for phone, tablet and desktop. The page draws with it and `geo.js` models the same sizes.
- The diagram is not squeezed into its box. When it is wider, it opens zoomed out (never below the minimum zoom in `src/diagram.js`), with zoom buttons under it, drag to pan, pinch or ctrl + wheel to zoom; each step slides the view to the active wire.
- `python3 wire_check.py [flow_id ...]` walks every step at 390, 820 and 1366 px: the label never covers its wire or arrowhead, sits on no box, stays within 50 px of its wire on screen, every wire is at least 36 px long on screen, and the page never scrolls sideways.

`test.py` runs all three checks and fails on any problem.
