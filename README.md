# ArtBid

**Live digital art auctions.** Artists showcase original work and run timed auctions. Collectors bid in real time with live countdowns, bid history and instant winner notifications.

**Live demo:** [artbid-tau.vercel.app](https://artbid-tau.vercel.app) · the API runs on Render's free tier, so the first request after a while may take ~30 s while it wakes up.

_Internship project at Brainy Beam._

## Features

### For collectors

- **Auction floor:** live, upcoming and results tabs, a featured lot, live stats ("next hammer in…"), a stream of incoming bids, and "closing soon" markers.
- **Auction rooms:** the artwork in a draggable 3D gold frame, an odometer-style rolling price, a burning countdown "fuse", quick bids, an anonymous "someone is placing a bid…" signal, haptics on outbid and opt-in sound.
- **My bids:** where you stand (leading, outbid, won, committed), colour-coded cards and a one-tap "Bid again".
- **Notifications:** a timeline grouped by day, live toasts, and a 3D winner reveal with light rays and confetti.

### For artists

- **Studio dashboard:** a greeting with quick actions, key numbers (sold, live, bids received, total raised) and an accessible sales chart.
- **Profile and portfolio:** avatar, cover, statement and links. The public studio page shows live auctions and a salon-style portfolio.
- **Uploads and auctions:** artworks are auto-optimised to WebP. Auctions can start now or be scheduled, and can be cancelled before they start.

### Exploring the art

- **3D gallery** (`/virtual-gallery`): a WebGL walk-through hall with the newest works hung under spotlights. Drag to look around, scroll or use W A S D to walk, and click a frame to step closer.
- **The Night Gallery homepage:** a spot-lit salon hang that follows the cursor, a walkable gallery wall, the artist of the week and a live ticker.
- **Gallery page:** an exhibition layout with mediums as "rooms", a salon wall with depth parallax, quick view, and a full-screen viewer with deep zoom and "view in a room".
- **Curated exhibitions** with posters and statements, and shared-element transitions where the artwork glides into its page.
- **Gallery doors:** a 3D double-door transition for the big entrances.
- **Day and night themes**, all motion respects reduced-motion, and pages are AA-contrast and keyboard-accessible.

### Under the hood

- **Real-time:** Socket.IO for bids, extensions, results and viewer counts, a server-synced countdown (lowest-RTT clock sample) and a polling fallback.
- **Auction engine:** atomic, race-safe bidding, anti-sniping extensions, and automatic `scheduled → live → ended` with winner detection.
- **Security:**
  - session revocation on sign-out (JWT `jti` deny-list)
  - bidder pseudonyms in all public data
  - per-account login limits
  - hardened sockets and upload format checks
  - zod validation, CSP and security headers
- **Reliability:** cold starts don't sign users out, idempotent requests retry, and stale chunks reload after a deploy.
- **Performance and SEO:** lazy-loaded routes (three.js loads only on the 3D page) and responsive images. Dynamic titles, Open Graph previews, `robots.txt`, a live `sitemap.xml` and real 404s.
- **Trust pages:** About, How bidding works, Terms and Privacy (drafts).

## Tech stack

| Layer | Tools |
|---|---|
| Client | React 19, Vite 6, React Router 7, Tailwind CSS 4, three.js, Axios, Socket.IO client |
| Server | Node 20+, Express 5, Mongoose 8, Socket.IO 4, zod, JWT (httpOnly cookie), Multer, sharp, Nodemailer |
| Data | MongoDB (local or Atlas), Cloudinary (optional image storage) |
| Tests | Vitest, Supertest, mongodb-memory-server, Testing Library (server 53, client 94) |

## Getting started

```bash
npm run install:all
cp server/.env.example server/.env      # set MONGODB_URI and JWT_SECRET
cp client/.env.example client/.env
npm run seed                            # demo artists, artworks, auctions, bids
npm run dev                             # API :5000 · client :5173
```

**Demo accounts** (password `Password@123`)

| Role | Email |
|---|---|
| Artist | meera@artbid.test, arjun@artbid.test, zoya@artbid.test |
| Collector | rohan@artbid.test, aisha@artbid.test |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and client with hot reload |
| `npm run seed` | Reset the database with demo data (local databases only, unless `SEED_ALLOW_REMOTE=yes`) |
| `npm test` | Server and client test suites |
| `npm run race-test --prefix server` | Fires 20 simultaneous bids at a running server and checks consistency |
| `npm run build` | Production build of the client |

## Project structure

```
server/src    config · models · validators · middleware · controllers · routes
              services (auction engine, lifecycle, notifications, storage, email) · sockets · scripts
server/tests  auth · session · bidding · lifecycle · sockets · privacy · rate limits · hardening · image processing
client/src    components/ui (design system) · layouts · context · hooks · lib
              features: artworks · auctions · artists · exhibitions · gallery · home · notifications
                        studio · users · virtual-gallery (three.js scene) · transitions (gallery doors)
              pages: home · gallery · artworks · auctions · artists · exhibitions · studio · bids
                     notifications · auth · info (about, how it works, terms, privacy) · virtual-gallery
client/api    serverless helpers on Vercel (share previews, sitemap)
```

## How bidding stays correct

1. Every bid amount is unique per auction (MongoDB unique index).
2. A bid is applied with a single atomic update that only matches if the auction is open **on the database clock** and the amount is at least `current price + increment`.
3. A losing concurrent bid is removed and the bidder gets `409` with the new minimum.
4. Closing flips the status atomically; the highest bidder at that instant is the winner, exactly once.

## Deployment

Client on **Vercel** (it proxies `/api` to the API, so cookies stay first-party), API with Socket.IO on **Render**, database on **MongoDB Atlas**, images on **Cloudinary**. See `render.yaml` and `client/vercel.json`.
